package expo.modules.pausedevintel

import android.Manifest
import android.app.AppOpsManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant

/**
 * Task 01 minimal native probe skeleton.
 * Full signal collection, lifecycle listeners, and runtime windows belong to Task 04.
 *
 * Security invariants:
 * - Never reads call numbers, call logs, call audio, SMS, or broad app inventory.
 * - Unknown / denied / unsupported always return null with explicit unavailableReason.
 * - Targeted remote-tool check uses explicit <queries> list only (no QUERY_ALL_PACKAGES).
 */
class PauseDeviceIntelligenceModule : Module() {
  private val targetedRemotePackages = listOf(
    "com.anydesk.anydeskandroid",
    "com.teamviewer.quicksupport.market",
    "com.teamviewer.teamviewer.market.mobile",
    "com.carriez.flutter_hbb",
    "com.google.chromeremotedesktop"
  )

  private fun nowIso(): String =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Instant.now().toString()
    else System.currentTimeMillis().toString()

  private fun hasPhoneStatePermission(context: Context): Boolean =
    ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) ==
      PackageManager.PERMISSION_GRANTED

  private fun hasUsageAccess(context: Context): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        Process.myUid(),
        context.packageName
      )
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        Process.myUid(),
        context.packageName
      )
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  override fun definition() = ModuleDefinition {
    Name("PauseDeviceIntelligence")

    AsyncFunction("getCapabilities") {
      val context = appContext.reactContext
      val hasTelephony = context?.packageManager?.hasSystemFeature(PackageManager.FEATURE_TELEPHONY) ?: false
      mapOf(
        "platform" to "android",
        "apiLevel" to Build.VERSION.SDK_INT,
        "telephonySupported" to hasTelephony,
        "usageAccessSupported" to true,
        "targetedPackageVisibilitySupported" to true,
        "activeScreenSharingSupported" to false,
        "callAudioSupported" to false,
        "notes" to listOf(
          "Task 01 minimal probe skeleton; full collector is implemented in Task 04.",
          "Active screen sharing in third-party apps is excluded from v1."
        )
      )
    }

    AsyncFunction("getPermissionStates") {
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "phoneState" to "unsupported",
        "usageAccess" to "unsupported"
      )
      val phoneState = if (hasPhoneStatePermission(context)) "granted" else "denied"
      val usageState = if (hasUsageAccess(context)) "granted" else "special_access_required"
      mapOf(
        "phoneState" to phoneState,
        "usageAccess" to usageState
      )
    }

    AsyncFunction("probeCallState") {
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "availability" to "error",
        "isOffHookProxy" to null,
        "unavailableReason" to "react_context_unavailable",
        "observedAtIso" to nowIso()
      )
      if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
        return@AsyncFunction mapOf(
          "availability" to "unsupported",
          "isOffHookProxy" to null,
          "unavailableReason" to "no_telephony_feature",
          "observedAtIso" to nowIso()
        )
      }
      if (!hasPhoneStatePermission(context)) {
        return@AsyncFunction mapOf(
          "availability" to "permission_denied",
          "isOffHookProxy" to null,
          "unavailableReason" to "read_phone_state_not_granted",
          "observedAtIso" to nowIso()
        )
      }
      return@AsyncFunction try {
        val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
          ?: return@AsyncFunction mapOf(
            "availability" to "unsupported",
            "isOffHookProxy" to null,
            "unavailableReason" to "telephony_service_unavailable",
            "observedAtIso" to nowIso()
          )
        @Suppress("DEPRECATION")
        val state = tm.callState
        val isOffHook = state == TelephonyManager.CALL_STATE_OFFHOOK
        mapOf(
          "availability" to "observed",
          "isOffHookProxy" to isOffHook,
          "unavailableReason" to null,
          "observedAtIso" to nowIso()
        )
      } catch (e: SecurityException) {
        mapOf(
          "availability" to "permission_denied",
          "isOffHookProxy" to null,
          "unavailableReason" to "security_exception",
          "observedAtIso" to nowIso()
        )
      }
    }

    AsyncFunction("probeUsageAccess") {
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "availability" to "error",
        "hasUsageAccess" to null,
        "unavailableReason" to "react_context_unavailable",
        "observedAtIso" to nowIso()
      )
      val allowed = hasUsageAccess(context)
      mapOf(
        "availability" to if (allowed) "observed" else "permission_denied",
        "hasUsageAccess" to if (allowed) true else null,
        "unavailableReason" to if (allowed) null else "usage_access_special_permission_not_granted",
        "observedAtIso" to nowIso()
      )
    }

    AsyncFunction("probeTargetedRemoteApps") {
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "availability" to "error",
        "checkedPackageCount" to 0,
        "visibleTargetedToolCount" to null,
        "unavailableReason" to "react_context_unavailable",
        "observedAtIso" to nowIso()
      )
      val pm = context.packageManager
      var count = 0
      for (pkg in targetedRemotePackages) {
        try {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
          } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(pkg, 0)
          }
          count += 1
        } catch (_: PackageManager.NameNotFoundException) {
          // Not installed or not visible under scoped <queries>
        }
      }
      mapOf(
        "availability" to "observed",
        "checkedPackageCount" to targetedRemotePackages.size,
        "visibleTargetedToolCount" to count,
        "unavailableReason" to null,
        "observedAtIso" to nowIso()
      )
    }
  }
}
