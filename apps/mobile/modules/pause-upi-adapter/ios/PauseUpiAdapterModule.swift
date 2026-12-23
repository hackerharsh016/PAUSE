import ExpoModulesCore

/**
 * Task 01 iOS stub. Provider-specific URL schemes are independently gated and untested on Windows.
 */
public class PauseUpiAdapterModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PauseUpiAdapter")

    AsyncFunction("discoverHandlers") { () -> [String: Any] in
      return [
        "platform": "ios",
        "handlers": [],
        "availability": "unsupported",
        "unavailableReason": "ios_upi_schemes_not_validated"
      ]
    }

    AsyncFunction("canOpenUri") { (_: String, _: String?) -> [String: Any] in
      return [
        "canOpen": false,
        "resolvedPackage": NSNull(),
        "reason": "ios_upi_schemes_not_validated"
      ]
    }

    AsyncFunction("launchUri") { (request: [String: Any]) -> [String: Any] in
      let dryRun = request["dryRun"] as? Bool ?? true
      return [
        "status": dryRun ? "DRY_RUN" : "UNSUPPORTED_PLATFORM",
        "resolvedPackage": NSNull(),
        "redactedUri": "[REDACTED_URI]",
        "detail": dryRun
          ? "Dry-run only on iOS stub. No external app launched."
          : "Live UPI handoff disabled on iOS until URL schemes are verified."
      ]
    }
  }
}
