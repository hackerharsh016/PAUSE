import { requireOptionalNativeModule } from 'expo';
import type { NativeUpiAdapterInterface } from './PauseUpiAdapter.types';

export const PauseUpiAdapterNative =
  requireOptionalNativeModule<NativeUpiAdapterInterface>('PauseUpiAdapter');
