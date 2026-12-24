package expo.modules.pauseupiadapter

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Task 07 hardened UPI Intent adapter.
 *
 * Security invariants:
 * - Dry-run by default. Never launches an external app unless dryRun=false AND ownerConfirmed=true.
 * - Atomic compare-and-set (`launchInFlight`) prevents double-launch from rapid calls.
 * - Scoped to `upi://pay` ACTION_VIEW only; rejects arbitrary schemes/hosts/userinfo/fragments.
 * - Never logs raw VPA, payee name, note, or signature.
 * - Never fabricates merchant IDs, references, or signatures.
 */
class PauseUpiAdapterModule : Module() {
  private val launchInFlight = AtomicBoolean(false)
  private val knownProviders = mapOf(
    "com.google.android.apps.nbu.paisa.user" to "gpay",
    "com.phonepe.app" to "phonepe",
    "net.one97.paytm" to "paytm",
    "in.org.npci.upiapp" to "bhim"
  )

  private fun isSafeUpiUri(raw: String): Boolean {
    return try {
      val uri = Uri.parse(raw)
      uri.scheme.equals("upi", ignoreCase = true) &&
        uri.host.equals("pay", ignoreCase = true) &&
        uri.userInfo.isNullOrEmpty() &&
        uri.fragment.isNullOrEmpty() &&
        uri.path.isNullOrEmpty()
    } catch (_: Exception) {
      false
    }
  }

  private fun redactUri(raw: String): String {
    val qIdx = raw.indexOf('?')
    if (qIdx == -1) return raw.take(32)
    val base = raw.substring(0, qIdx)
    val query = raw.substring(qIdx + 1)
    val redacted = query.split("&").joinToString("&") { part ->
      val eq = part.indexOf('=')
      if (eq == -1) part
      else {
        val k = part.substring(0, eq)
        if (k in setOf("pa", "pn", "tn", "sign", "tr", "tid")) "$k=[REDACTED]" else part
      }
    }
    return "$base?$redacted"
  }

  private fun queryHandlers(pm: PackageManager, uri: Uri, targetPkg: String?): List<android.content.pm.ResolveInfo> {
    val intent = Intent(Intent.ACTION_VIEW, uri).apply {
      if (!targetPkg.isNullOrBlank()) {
        setPackage(targetPkg)
      }
    }
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY.toLong()))
    } else {
      @Suppress("DEPRECATION")
      pm.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("PauseUpiAdapter")

    AsyncFunction("discoverHandlers") {
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "platform" to "android",
        "handlers" to emptyList<Map<String, Any?>>(),
        "availability" to "error",
        "unavailableReason" to "react_context_unavailable"
      )
      val pm = context.packageManager
      val probeUri = Uri.parse("upi://pay")
      val resolved = queryHandlers(pm, probeUri, null)
      val handlers = resolved.mapNotNull { info ->
        val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
        val label = info.loadLabel(pm).toString()
        val versionName = try {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0)).versionName
          } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(pkg, 0).versionName
          }
        } catch (_: PackageManager.NameNotFoundException) {
          null
        }
        mapOf(
          "packageName" to pkg,
          "label" to label,
          "versionName" to versionName,
          "knownProviderId" to (knownProviders[pkg] ?: "unknown")
        )
      }
      mapOf(
        "platform" to "android",
        "handlers" to handlers,
        "availability" to "observed",
        "unavailableReason" to null
      )
    }

    AsyncFunction("canOpenUri") { uriRaw: String, packageName: String? ->
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "canOpen" to false,
        "resolvedPackage" to null,
        "reason" to "react_context_unavailable"
      )
      if (!isSafeUpiUri(uriRaw)) {
        return@AsyncFunction mapOf(
          "canOpen" to false,
          "resolvedPackage" to null,
          "reason" to "invalid_or_unsafe_upi_uri"
        )
      }
      val uri = Uri.parse(uriRaw)
      val matches = queryHandlers(context.packageManager, uri, packageName)
      if (matches.isEmpty()) {
        return@AsyncFunction mapOf(
          "canOpen" to false,
          "resolvedPackage" to null,
          "reason" to "no_compatible_handler"
        )
      }
      val pkg = matches.first().activityInfo?.packageName
      if (!packageName.isNullOrBlank() && pkg != packageName) {
        return@AsyncFunction mapOf(
          "canOpen" to false,
          "resolvedPackage" to pkg,
          "reason" to "resolved_package_mismatch"
        )
      }
      mapOf(
        "canOpen" to true,
        "resolvedPackage" to pkg,
        "reason" to "handler_available"
      )
    }

    AsyncFunction("launchUri") { request: Map<String, Any?> ->
      val uriRaw = (request["uri"] as? String).orEmpty()
      val packageName = request["packageName"] as? String
      val dryRun = (request["dryRun"] as? Boolean) ?: true
      val ownerConfirmed = (request["ownerConfirmed"] as? Boolean) ?: false
      val redacted = redactUri(uriRaw)

      if (!isSafeUpiUri(uriRaw)) {
        return@AsyncFunction mapOf(
          "status" to "REJECTED_INVALID_URI",
          "resolvedPackage" to null,
          "redactedUri" to redacted,
          "detail" to "Rejected non-upi://pay or unsafe URI."
        )
      }
      if (dryRun) {
        return@AsyncFunction mapOf(
          "status" to "DRY_RUN",
          "resolvedPackage" to packageName,
          "redactedUri" to redacted,
          "detail" to "Dry-run validated URI syntax only. No external app launched."
        )
      }
      if (!ownerConfirmed) {
        return@AsyncFunction mapOf(
          "status" to "GATE_BLOCKED",
          "resolvedPackage" to null,
          "redactedUri" to redacted,
          "detail" to "Live launch blocked: explicit owner confirmation required."
        )
      }

      val activity = appContext.currentActivity ?: return@AsyncFunction mapOf(
        "status" to "ERROR",
        "resolvedPackage" to null,
        "redactedUri" to redacted,
        "detail" to "No foreground Activity available."
      )
      val uri = Uri.parse(uriRaw)
      val matches = queryHandlers(activity.packageManager, uri, packageName)
      if (matches.isEmpty()) {
        return@AsyncFunction mapOf(
          "status" to "REJECTED_NO_HANDLER",
          "resolvedPackage" to null,
          "redactedUri" to redacted,
          "detail" to "No installed compatible UPI handler found."
        )
      }
      val resolvedPkg = matches.first().activityInfo?.packageName
      if (!packageName.isNullOrBlank() && resolvedPkg != packageName) {
        return@AsyncFunction mapOf(
          "status" to "REJECTED_PACKAGE_MISMATCH",
          "resolvedPackage" to resolvedPkg,
          "redactedUri" to redacted,
          "detail" to "Resolved package does not match requested package."
        )
      }

      if (!launchInFlight.compareAndSet(false, true)) {
        return@AsyncFunction mapOf(
          "status" to "GATE_BLOCKED",
          "resolvedPackage" to null,
          "redactedUri" to redacted,
          "detail" to "A launch attempt is already in flight."
        )
      }
      return@AsyncFunction try {
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
          if (!packageName.isNullOrBlank()) {
            setPackage(packageName)
          }
        }
        activity.startActivity(intent)
        mapOf(
          "status" to "LAUNCHED_UNVERIFIED_RETURN",
          "resolvedPackage" to resolvedPkg,
          "redactedUri" to redacted,
          "detail" to "External Activity started (stop before authentication). Outcome unverified."
        )
      } catch (e: Exception) {
        mapOf(
          "status" to "ERROR",
          "resolvedPackage" to resolvedPkg,
          "redactedUri" to redacted,
          "detail" to "Launch failed before handoff completion: ${e::class.java.simpleName}"
        )
      } finally {
        launchInFlight.set(false)
      }
    }
  }
}
