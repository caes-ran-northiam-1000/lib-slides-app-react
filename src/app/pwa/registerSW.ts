import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { APP_CONFIG } from '../config';

export interface SWState {
  registered: boolean;
  needRefresh: boolean;
  offlineReady: boolean;
  error: Error | null;
}

let state: SWState = {
  registered: false,
  needRefresh: false,
  offlineReady: false,
  error: null,
};

const listeners = new Set<() => void>();
let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;
let intervalId: number | undefined;

function setState(patch: Partial<SWState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function initServiceWorker(): void {
  if (updateSW || !('serviceWorker' in navigator)) return;

  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      setState({ needRefresh: true });
    },
    onOfflineReady() {
      setState({ offlineReady: true });
    },
    onRegisteredSW(_swUrl, registration) {
      setState({ registered: true });
      if (!registration) return;
      window.clearInterval(intervalId);
      intervalId = window.setInterval(() => {
        if (registration.installing || !navigator.onLine) return;
        registration.update().catch(() => undefined);
      }, APP_CONFIG.pwa.updateCheckIntervalMs);
    },
    onRegisterError(error) {
      console.error('[PWA] Service worker registration failed', error);
      setState({ error: error instanceof Error ? error : new Error(String(error)) });
    },
  });
}

export async function applyUpdate(): Promise<void> {
  if (!updateSW) return;
  await updateSW(true); // activates the waiting worker and reloads
}

export function dismissUpdate(): void {
  setState({ needRefresh: false });
}

export function dismissOfflineReady(): void {
  setState({ offlineReady: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

export function useServiceWorker() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { ...s, applyUpdate, dismissUpdate, dismissOfflineReady };
}
