package expo.modules.pausedevintel

import android.Manifest
import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.os.SystemClock
import android.provider.Settings
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

/**
 * Task 04 Android native intelligence module.
 *
 * Security & privacy invariants:
 * - NO QUERY_ALL_PACKAGES, AccessibilityService, READ_SMS, READ_CALL_LOG, microphone, or overlay.
 * - Optional READ_PHONE_STATE & Usage Access checked strictly on demand.
 * - Off-hook call state may include dialling; NO phone numbers or audio ever read.
 * - UsageEvents aggregated locally to counts/booleans; NO raw app timeline leaves device.
 * - Monotonic elapsedRealtime tracks call duration ONLY for transitions observed in-session.
 */
class PauseDeviceIntelligenceModule : Module() {
  private val observing = AtomicBoolean(false)
  private val offHookState = AtomicReference<Boolean?>(null)
  private val observedCallStartElapsedMs = AtomicLong(-1L)
  private var telephonyCallback: Any? = null
  @Suppress("DEPRECATION")
  private var legacyListener: PhoneStateListener? = null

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

  private fun updateCallState(state: Int) {
    val isOffHook = state == TelephonyManager.CALL_STATE_OFFHOOK
    val previous = offHookState.getAndSet(isOffHook)
    if (isOffHook && previous == false) {
      observedCallStartElapsedMs.set(SystemClock.elapsedRealtime())
    } else if (!isOffHook) {
      observedCallStartElapsedMs.set(-1L)
    }
  }

  private fun stopListener() {
    val context = appContext.reactContext ?: return
    val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val cb = telephonyCallback as? TelephonyCallback
        if (cb != null) tm.unregisterTelephonyCallback(cb)
        telephonyCallback = null
      } else {
        @Suppress("DEPRECATION")
        val listener = legacyListener
        if (listener != null) {
          @Suppress("DEPRECATION")
          tm.listen(listener, PhoneStateListener.LISTEN_NONE)
        }
        legacyListener = null
      }
    } catch (_: Exception) {
      // Defensive cleanup on lifecycle teardown
    } finally {
      observing.set(false)
      observedCallStartElapsedMs.set(-1L)
    }
  }

  private fun signalMap(
    value: Any?,
    availability: String,
    source: String,
    ts: String,
    reason: String? = null
  ): Map<String, Any?> = mapOf(
    "value" to value,
    "availability" to availability,
    "source" to source,
    "observedAtIso" to ts,
    "unavailableReason" to reason
  )

  private fun collectForegroundEvents(
    context: Context,
    startMs: Long,
    endMs: Long
  ): List<DeviceSignalAggregator.ForegroundEvent>? {
    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return null
    val events = usm.queryEvents(startMs, endMs) ?: return null
    val result = mutableListOf<DeviceSignalAggregator.ForegroundEvent>()
    val event = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      @Suppress("DEPRECATION")
      val isForeground =
        event.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
          event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
      if (isForeground && event.packageName != null) {
        result.add(DeviceSignalAggregator.ForegroundEvent(event.packageName, event.timeStamp))
      }
    }
    return result
  }

  override fun definition() = ModuleDefinition {
    Name("PauseDeviceIntelligence")

    OnDestroy {
      stopListener()
    }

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
          "Tool list version: ${DeviceSignalAggregator.TOOL_LIST_VERSION}.",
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

    AsyncFunction("openUsageAccessSettings") {
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      return@AsyncFunction try {
        val scopedIntent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
          data = Uri.parse("package:${activity.packageName}")
        }
        try {
          activity.startActivity(scopedIntent)
        } catch (_: Exception) {
          activity.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        }
        true
      } catch (_: Exception) {
        false
      }
    }

    AsyncFunction("startSessionObservation") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      if (!hasPhoneStatePermission(context) ||
        !context.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)
      ) {
        return@AsyncFunction false
      }
      if (observing.get()) return@AsyncFunction true
      val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        ?: return@AsyncFunction false
      return@AsyncFunction try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
            override fun onCallStateChanged(state: Int) {
              updateCallState(state)
            }
          }
          tm.registerTelephonyCallback(ContextCompat.getMainExecutor(context), cb)
          telephonyCallback = cb
        } else {
          @Suppress("DEPRECATION")
          val listener = object : PhoneStateListener() {
            override fun onCallStateChanged(state: Int, phoneNumber: String?) {
              // Deliberately ignore phoneNumber — never stored or returned.
              updateCallState(state)
            }
          }
          @Suppress("DEPRECATION")
          tm.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
          legacyListener = listener
        }
        observing.set(true)
        true
      } catch (_: SecurityException) {
        false
      }
    }

    AsyncFunction("stopSessionObservation") {
      stopListener()
    }

    AsyncFunction("probeCallState") {
      val ts = nowIso()
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "availability" to "error",
        "isOffHookProxy" to null,
        "unavailableReason" to "react_context_unavailable",
        "observedAtIso" to ts
      )
      if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
        return@AsyncFunction mapOf(
          "availability" to "unsupported",
          "isOffHookProxy" to null,
          "unavailableReason" to "no_telephony_feature",
          "observedAtIso" to ts
        )
      }
      if (!hasPhoneStatePermission(context)) {
        return@AsyncFunction mapOf(
          "availability" to "permission_denied",
          "isOffHookProxy" to null,
          "unavailableReason" to "read_phone_state_not_granted",
          "observedAtIso" to ts
        )
      }
      return@AsyncFunction try {
        val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
          ?: return@AsyncFunction mapOf(
            "availability" to "unsupported",
            "isOffHookProxy" to null,
            "unavailableReason" to "telephony_service_unavailable",
            "observedAtIso" to ts
          )
        @Suppress("DEPRECATION")
        val isOffHook = tm.callState == TelephonyManager.CALL_STATE_OFFHOOK
        mapOf(
          "availability" to "observed",
          "isOffHookProxy" to isOffHook,
          "unavailableReason" to null,
          "observedAtIso" to ts
        )
      } catch (_: SecurityException) {
        mapOf(
          "availability" to "permission_denied",
          "isOffHookProxy" to null,
          "unavailableReason" to "security_exception",
          "observedAtIso" to ts
        )
      }
    }

    AsyncFunction("probeUsageAccess") {
      val ts = nowIso()
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "availability" to "error",
        "hasUsageAccess" to null,
        "unavailableReason" to "react_context_unavailable",
        "observedAtIso" to ts
      )
      val allowed = hasUsageAccess(context)
      mapOf(
        "availability" to if (allowed) "observed" else "permission_denied",
        "hasUsageAccess" to if (allowed) true else null,
        "unavailableReason" to if (allowed) null else "usage_access_special_permission_not_granted",
        "observedAtIso" to ts
      )
    }

    AsyncFunction("probeTargetedRemoteApps") {
      val ts = nowIso()
      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "availability" to "error",
        "checkedPackageCount" to 0,
        "visibleTargetedToolCount" to null,
        "unavailableReason" to "react_context_unavailable",
        "observedAtIso" to ts
      )
      val pm = context.packageManager
      var count = 0
      for (pkg in DeviceSignalAggregator.TARGETED_REMOTE_PACKAGES) {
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
        "checkedPackageCount" to DeviceSignalAggregator.TARGETED_REMOTE_PACKAGES.size,
        "visibleTargetedToolCount" to count,
        "unavailableReason" to null,
        "observedAtIso" to ts
      )
    }

    AsyncFunction("collectSnapshot") { config: Map<String, Any?>? ->
      val ts = nowIso()
      val nowEpochMs = System.currentTimeMillis()
      val nowElapsedMs = SystemClock.elapsedRealtime()
      val installWindowHours = (config?.get("remoteInstallWindowHours") as? Number)?.toLong() ?: 48L
      val usageWindowMinutes = (config?.get("remoteUsageWindowMinutes") as? Number)?.toLong() ?: 30L
      val switchWindowMinutes = (config?.get("appSwitchWindowMinutes") as? Number)?.toLong() ?: 5L

      val context = appContext.reactContext ?: return@AsyncFunction mapOf(
        "platform" to "android",
        "toolListVersion" to DeviceSignalAggregator.TOOL_LIST_VERSION,
        "collectedAtIso" to ts,
        "activeCall" to signalMap(null, "error", "android_telephony", ts, "react_context_unavailable"),
        "callDurationSeconds" to signalMap(null, "error", "android_telephony", ts, "react_context_unavailable"),
        "recentRemoteAppInstall" to signalMap(null, "error", "android_package_manager", ts, "react_context_unavailable"),
        "recentRemoteAppUsage" to signalMap(null, "error", "android_usage_stats", ts, "react_context_unavailable"),
        "communicationAppSwitchCount" to signalMap(null, "error", "android_usage_stats", ts, "react_context_unavailable")
      )

      // 1. Call state + duration proxy
      val hasTel = context.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)
      var activeCallObs: Map<String, Any?>
      var callDurObs: Map<String, Any?>
      if (!hasTel) {
        activeCallObs = signalMap(null, "unsupported", "android_telephony", ts, "no_telephony_feature")
        callDurObs = signalMap(null, "unsupported", "android_telephony", ts, "no_telephony_feature")
      } else if (!hasPhoneStatePermission(context)) {
        activeCallObs = signalMap(null, "permission_denied", "android_telephony", ts, "read_phone_state_not_granted")
        callDurObs = signalMap(null, "permission_denied", "android_telephony", ts, "read_phone_state_not_granted")
      } else {
        try {
          val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
          if (tm == null) {
            activeCallObs = signalMap(null, "unsupported", "android_telephony", ts, "telephony_service_unavailable")
            callDurObs = signalMap(null, "unsupported", "android_telephony", ts, "telephony_service_unavailable")
          } else {
            @Suppress("DEPRECATION")
            val isOffHook = tm.callState == TelephonyManager.CALL_STATE_OFFHOOK
            val startElapsed = observedCallStartElapsedMs.get().takeIf { it >= 0L }
            val duration = DeviceSignalAggregator.computeCallDurationSeconds(isOffHook, startElapsed, nowElapsedMs)
            activeCallObs = signalMap(isOffHook, "observed", "android_telephony", ts)
            callDurObs = if (duration != null) {
              signalMap(duration, "observed", "android_telephony", ts)
            } else {
              signalMap(null, "stale", "android_telephony", ts, "preexisting_call_unknown_start")
            }
          }
        } catch (_: SecurityException) {
          activeCallObs = signalMap(null, "permission_denied", "android_telephony", ts, "security_exception")
          callDurObs = signalMap(null, "permission_denied", "android_telephony", ts, "security_exception")
        }
      }

      // 2. Targeted remote-tool recent install (48h proposal)
      val installWindowMs = installWindowHours * 3_600_000L
      val pm = context.packageManager
      var recentInstallFound = false
      for (pkg in DeviceSignalAggregator.TARGETED_REMOTE_PACKAGES) {
        try {
          val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
          } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(pkg, 0)
          }
          if (DeviceSignalAggregator.isRecentInstall(info.firstInstallTime, nowEpochMs, installWindowMs)) {
            recentInstallFound = true
            break
          }
        } catch (_: PackageManager.NameNotFoundException) {
          // Not installed or not visible under scoped <queries>
        }
      }
      val installObs = signalMap(recentInstallFound, "observed", "android_package_manager", ts)

      // 3. UsageStatsManager bounded windows (30m remote tool use, 5m comm app switches)
      var usageObs: Map<String, Any?>
      var switchObs: Map<String, Any?>
      if (!hasUsageAccess(context)) {
        usageObs = signalMap(null, "permission_denied", "android_usage_stats", ts, "usage_access_not_granted")
        switchObs = signalMap(null, "permission_denied", "android_usage_stats", ts, "usage_access_not_granted")
      } else {
        try {
          val maxLookbackMs = maxOf(usageWindowMinutes, switchWindowMinutes) * 60_000L
          val events = collectForegroundEvents(context, nowEpochMs - maxLookbackMs, nowEpochMs)
          if (events == null) {
            usageObs = signalMap(null, "unsupported", "android_usage_stats", ts, "usage_events_unavailable")
            switchObs = signalMap(null, "unsupported", "android_usage_stats", ts, "usage_events_unavailable")
          } else {
            val remoteUsed = DeviceSignalAggregator.hasRecentRemoteToolUsage(
              events,
              nowEpochMs - usageWindowMinutes * 60_000L,
              nowEpochMs
            )
            val commSwitches = DeviceSignalAggregator.countCommunicationSwitches(
              events,
              nowEpochMs - switchWindowMinutes * 60_000L,
              nowEpochMs
            )
            usageObs = signalMap(remoteUsed, "observed", "android_usage_stats", ts)
            switchObs = signalMap(commSwitches, "observed", "android_usage_stats", ts)
          }
        } catch (_: SecurityException) {
          usageObs = signalMap(null, "permission_denied", "android_usage_stats", ts, "security_exception")
          switchObs = signalMap(null, "permission_denied", "android_usage_stats", ts, "security_exception")
        }
      }

      mapOf(
        "platform" to "android",
        "toolListVersion" to DeviceSignalAggregator.TOOL_LIST_VERSION,
        "collectedAtIso" to ts,
        "activeCall" to activeCallObs,
        "callDurationSeconds" to callDurObs,
        "recentRemoteAppInstall" to installObs,
        "recentRemoteAppUsage" to usageObs,
        "communicationAppSwitchCount" to switchObs
      )
    }
  }
}
