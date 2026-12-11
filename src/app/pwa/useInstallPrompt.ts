import { useCallback, useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export type InstallResult = 'accepted' | 'dismissed' | 'unavailable';

interface InstallState {
  canInstall: boolean;
  isInstalled: boolean;
  isIos: boolean;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// Captured at module load: the browser can fire this before any component mounts.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = detectStandalone();
const ios = detectIos();
const listeners = new Set<() => void>();

function compute(): InstallState {
  return { canInstall: !!deferredPrompt && !installed, isInstalled: installed, isIos: ios };
}
let snapshot = compute();

function emit() {
  snapshot = compute();
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    emit();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', (e) => {
    installed = e.matches || installed;
    emit();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const serverSnapshot: InstallState = { canInstall: false, isInstalled: false, isIos: false };

export function useInstallPrompt() {
  const s = useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot);

  const promptInstall = useCallback(async (): Promise<InstallResult> => {
    if (!deferredPrompt) return 'unavailable';
    const evt = deferredPrompt;
    deferredPrompt = null; // a prompt event can only be used once
    emit();
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    return outcome;
  }, []);

  return { ...s, promptInstall };
}
