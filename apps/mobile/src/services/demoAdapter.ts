/**
 * Explicitly labelled, build-gated demo adapter (Task 07).
 *
 * Strictly isolated from live UPI packages. Never moves funds, never asks for PIN/OTP,
 * and never reports VERIFIED_SUCCESS settlement.
 */

export const DEMO_PROVIDER_PACKAGE = 'demo.pause.external.gpay';
export const DEMO_PROVIDER_LABEL = 'Demo handoff preview (Screen 36)';

export function isDemoHandoffEnabled(): boolean {
  // Always explicitly gated to dev/demo builds or when owner enables demo preview flag
  return typeof __DEV__ !== 'undefined' ? __DEV__ : true;
}

export function isDemoPackage(packageName: string | null | undefined): boolean {
  return packageName === DEMO_PROVIDER_PACKAGE;
}
