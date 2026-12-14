import { useEffect } from 'react';
import { notifyOtaAppReady } from '../../engine/otaUpdater';

// Only acknowledge the update after the active lazy view has committed.
export function OtaReady() {
  useEffect(notifyOtaAppReady, []);
  return null;
}
