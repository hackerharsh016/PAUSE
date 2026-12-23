import ExpoModulesCore

/**
 * Task 04 iOS stub. Cross-app usage and remote-tool scanning are unsupported on iOS.
 * Permitted CallKit observation is evaluated separately in Task 09.
 */
public class PauseDeviceIntelligenceModule: Module {
  private func nowIso() -> String {
    ISO8601DateFormatter().string(from: Date())
  }

  private func unsupportedObs(_ source: String, _ reason: String, _ ts: String) -> [String: Any] {
    return [
      "value": NSNull(),
      "availability": "unsupported",
      "source": source,
      "observedAtIso": ts,
      "unavailableReason": reason
    ]
  }

  public func definition() -> ModuleDefinition {
    Name("PauseDeviceIntelligence")

    AsyncFunction("getCapabilities") { () -> [String: Any] in
      return [
        "platform": "ios",
        "apiLevel": NSNull(),
        "telephonySupported": false,
        "usageAccessSupported": false,
        "targetedPackageVisibilitySupported": false,
        "activeScreenSharingSupported": false,
        "callAudioSupported": false,
        "notes": [
          "Task 04 iOS stub: cross-app usage and remote-tool inspection are unsupported on iOS.",
          "CallKit probe evaluated in Task 09."
        ]
      ]
    }

    AsyncFunction("getPermissionStates") { () -> [String: Any] in
      return [
        "phoneState": "unsupported",
        "usageAccess": "unsupported"
      ]
    }

    AsyncFunction("openUsageAccessSettings") { () -> Bool in
      return false
    }

    AsyncFunction("startSessionObservation") { () -> Bool in
      return false
    }

    AsyncFunction("stopSessionObservation") { () -> Void in
      // no-op on iOS stub
    }

    AsyncFunction("probeCallState") { () -> [String: Any] in
      return [
        "availability": "unsupported",
        "isOffHookProxy": NSNull(),
        "unavailableReason": "ios_call_probe_deferred_to_task_09",
        "observedAtIso": self.nowIso()
      ]
    }

    AsyncFunction("probeUsageAccess") { () -> [String: Any] in
      return [
        "availability": "unsupported",
        "hasUsageAccess": NSNull(),
        "unavailableReason": "ios_usage_access_unsupported",
        "observedAtIso": self.nowIso()
      ]
    }

    AsyncFunction("probeTargetedRemoteApps") { () -> [String: Any] in
      return [
        "availability": "unsupported",
        "checkedPackageCount": 0,
        "visibleTargetedToolCount": NSNull(),
        "unavailableReason": "ios_package_visibility_unsupported",
        "observedAtIso": self.nowIso()
      ]
    }

    AsyncFunction("collectSnapshot") { (_: [String: Any]?) -> [String: Any] in
      let ts = self.nowIso()
      return [
        "platform": "ios",
        "toolListVersion": "ios-stub-v1",
        "collectedAtIso": ts,
        "activeCall": self.unsupportedObs("ios_callkit_stub", "ios_call_probe_deferred_to_task_09", ts),
        "callDurationSeconds": self.unsupportedObs("ios_callkit_stub", "ios_call_probe_deferred_to_task_09", ts),
        "recentRemoteAppInstall": self.unsupportedObs("ios_unsupported", "ios_package_visibility_unsupported", ts),
        "recentRemoteAppUsage": self.unsupportedObs("ios_unsupported", "ios_usage_access_unsupported", ts),
        "communicationAppSwitchCount": self.unsupportedObs("ios_unsupported", "ios_usage_access_unsupported", ts)
      ]
    }
  }
}
