import { requireOptionalNativeModule } from 'expo';
import type { NativeDeviceIntelligenceInterface } from './PauseDeviceIntelligence.types';

export const PauseDeviceIntelligenceNative =
  requireOptionalNativeModule<NativeDeviceIntelligenceInterface>('PauseDeviceIntelligence');
