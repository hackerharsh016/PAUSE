import ExpoModulesCore

/**
 * Task 01 iOS stub. Cross-app usage and remote-tool scanning are unsupported on iOS.
 * Permitted CallKit observation is evaluated separately in Task 09.
 */
public class PauseDeviceIntelligenceModule: Module {
  private func nowIso() -> String {
    ISO8601DateFormatter().string(from: Date())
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
          "Task 01 iOS stub: cross-app usage and remote-tool inspection are unsupported on iOS.",
          "CallKit probe deferred to Task 09."
        ]
      ]
    }

    AsyncFunction("getPermissionStates") { () -> [String: Any] in
      return [
        "phoneState": "unsupported",
        "usageAccess": "unsupported"
      ]
    }

    AsyncFunction("probeCallState") { () -> [String: Any] in
      return [
        "availability": "unsupported",
        "isOffHookProxy": NSNull(),
        "unavailableReason": "ios_call_probe_not_implemented_in_task_01",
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
  }
}
