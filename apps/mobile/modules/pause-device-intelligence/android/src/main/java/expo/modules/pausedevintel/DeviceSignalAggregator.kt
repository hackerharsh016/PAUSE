package expo.modules.pausedevintel

/**
 * Pure Kotlin aggregation & staleness helpers (unit-testable on JVM without Android runtime).
 *
 * Privacy invariants:
 * - Aggregate counts ONLY — raw cross-app timelines never leave the device.
 * - Unknown / stale / denied always remain null (never coerced to false or 0).
 */
object DeviceSignalAggregator {
  const val TOOL_LIST_VERSION = "2026-12-v1"

  // Targeted remote-support tools (NO QUERY_ALL_PACKAGES)
  val TARGETED_REMOTE_PACKAGES: Set<String> = setOf(
    "com.anydesk.anydeskandroid",
    "com.teamviewer.quicksupport.market",
    "com.teamviewer.teamviewer.market.mobile",
    "com.carriez.flutter_hbb",
    "com.google.chromeremotedesktop"
  )

  // Common communication apps used solely to compute bounded 5-min aggregate switch count
  val TARGETED_COMMUNICATION_PACKAGES: Set<String> = setOf(
    "com.whatsapp",
    "com.whatsapp.w4b",
    "org.telegram.messenger",
    "com.google.android.dialer",
    "com.android.dialer",
    "com.samsung.android.dialer",
    "com.google.android.apps.messaging",
    "com.truecaller"
  )

  data class ForegroundEvent(val packageName: String, val timestampMs: Long)

  fun countCommunicationSwitches(
    events: List<ForegroundEvent>,
    windowStartMs: Long,
    windowEndMs: Long,
    commPackages: Set<String> = TARGETED_COMMUNICATION_PACKAGES
  ): Int {
    if (windowEndMs < windowStartMs) return 0
    return events
      .asSequence()
      .filter { it.timestampMs in windowStartMs..windowEndMs }
      .count { it.packageName in commPackages }
  }

  fun hasRecentRemoteToolUsage(
    events: List<ForegroundEvent>,
    windowStartMs: Long,
    windowEndMs: Long,
    remotePackages: Set<String> = TARGETED_REMOTE_PACKAGES
  ): Boolean {
    if (windowEndMs < windowStartMs) return false
    return events.any { it.timestampMs in windowStartMs..windowEndMs && it.packageName in remotePackages }
  }

  fun isRecentInstall(
    firstInstallTimeMs: Long?,
    nowEpochMs: Long,
    windowMs: Long
  ): Boolean {
    if (firstInstallTimeMs == null || firstInstallTimeMs <= 0L || windowMs <= 0L) return false
    val ageMs = nowEpochMs - firstInstallTimeMs
    return ageMs in 0L..windowMs
  }

  /**
   * Computes monotonic call duration ONLY when transition to OFFHOOK was observed.
   * Preexisting off-hook calls return null (unknown duration).
   */
  fun computeCallDurationSeconds(
    isOffHook: Boolean,
    observedStartElapsedMs: Long?,
    nowElapsedMs: Long
  ): Int? {
    if (!isOffHook) return 0
    if (observedStartElapsedMs == null) return null
    val deltaMs = nowElapsedMs - observedStartElapsedMs
    if (deltaMs < 0L) return null
    return (deltaMs / 1000L).toInt()
  }

  fun isStale(observedAtMs: Long, nowMs: Long, maxAgeMs: Long): Boolean {
    if (maxAgeMs <= 0L) return false
    return nowMs < observedAtMs || (nowMs - observedAtMs) > maxAgeMs
  }
}
