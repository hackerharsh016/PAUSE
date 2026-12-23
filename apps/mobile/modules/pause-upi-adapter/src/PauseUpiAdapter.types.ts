export interface UpiHandlerInfo {
  packageName: string;
  label: string;
  versionName: string | null;
  knownProviderId: 'gpay' | 'phonepe' | 'paytm' | 'bhim' | 'unknown';
}

export interface UpiDiscoveryResult {
  platform: 'android' | 'ios' | 'web' | 'unknown';
  handlers: UpiHandlerInfo[];
  availability: 'observed' | 'unsupported' | 'error';
  unavailableReason: string | null;
}

export interface UpiCanOpenResult {
  canOpen: boolean;
  resolvedPackage: string | null;
  reason: string;
}

export interface UpiLaunchRequest {
  uri: string;
  packageName?: string | null;
  dryRun: boolean;
  ownerConfirmed: boolean;
}

export type UpiLaunchStatus =
  | 'DRY_RUN'
  | 'GATE_BLOCKED'
  | 'REJECTED_INVALID_URI'
  | 'REJECTED_NO_HANDLER'
  | 'REJECTED_PACKAGE_MISMATCH'
  | 'LAUNCHED_UNVERIFIED_RETURN'
  | 'UNSUPPORTED_PLATFORM'
  | 'ERROR';

export interface UpiLaunchResult {
  status: UpiLaunchStatus;
  resolvedPackage: string | null;
  redactedUri: string;
  detail: string;
}

export interface NativeUpiAdapterInterface {
  discoverHandlers(): Promise<UpiDiscoveryResult>;
  canOpenUri(uri: string, packageName: string | null): Promise<UpiCanOpenResult>;
  launchUri(request: UpiLaunchRequest): Promise<UpiLaunchResult>;
}
