import { Platform } from 'react-native';
import { PauseUpiAdapterNative } from './PauseUpiAdapterModule';
import type {
  NativeUpiAdapterInterface,
  UpiCanOpenResult,
  UpiDiscoveryResult,
  UpiLaunchRequest,
  UpiLaunchResult,
} from './PauseUpiAdapter.types';

export * from './PauseUpiAdapter.types';

export function redactUriForLog(raw: string): string {
  try {
    const qIdx = raw.indexOf('?');
    if (qIdx === -1) return raw.slice(0, 32);
    const base = raw.slice(0, qIdx);
    const query = raw.slice(qIdx + 1);
    const safePairs = query.split('&').map((part) => {
      const eq = part.indexOf('=');
      if (eq === -1) return part;
      const k = part.slice(0, eq);
      if (k === 'pa' || k === 'pn' || k === 'tn' || k === 'sign' || k === 'tr' || k === 'tid') {
        return `${k}=[REDACTED]`;
      }
      return part;
    });
    return `${base}?${safePairs.join('&')}`;
  } catch {
    return '[REDACTED_URI]';
  }
}

export function createUpiAdapterFallback(
  reason = 'native_upi_adapter_unavailable',
): NativeUpiAdapterInterface {
  const plat =
    Platform.OS === 'android' || Platform.OS === 'ios' || Platform.OS === 'web'
      ? Platform.OS
      : 'unknown';

  return {
    async discoverHandlers(): Promise<UpiDiscoveryResult> {
      return {
        platform: plat,
        handlers: [],
        availability: 'unsupported',
        unavailableReason: reason,
      };
    },
    async canOpenUri(): Promise<UpiCanOpenResult> {
      return {
        canOpen: false,
        resolvedPackage: null,
        reason,
      };
    },
    async launchUri(request: UpiLaunchRequest): Promise<UpiLaunchResult> {
      const redactedUri = redactUriForLog(request.uri);
      if (request.dryRun) {
        return {
          status: 'DRY_RUN',
          resolvedPackage: request.packageName ?? null,
          redactedUri,
          detail: `Dry-run only (${reason}). No external app was launched.`,
        };
      }
      return {
        status: 'UNSUPPORTED_PLATFORM',
        resolvedPackage: null,
        redactedUri,
        detail: `Live launch unavailable: ${reason}`,
      };
    },
  };
}

export function getUpiAdapter(): NativeUpiAdapterInterface {
  return PauseUpiAdapterNative ?? createUpiAdapterFallback();
}
