import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Capture beforeinstallprompt globally at module load so we never miss it
// if it fires before PWAInstallButton mounts (e.g., before/after sign-in).
let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
let installedGlobal = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  installedGlobal =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    installedGlobal = true;
    deferredPromptGlobal = null;
    notifyListeners();
  });
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isInIframe: false,
      isInAppBrowser: false,
      isSamsungBrowser: false,
      isFirefox: false,
    };
  }

  const ua = window.navigator.userAgent.toLowerCase();
  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isSamsungBrowser = /samsungbrowser/.test(ua);
  const isFirefox = /firefox|fxios/.test(ua);
  const isInAppBrowser =
    /; wv\)/.test(ua) ||
    /\b(fbav|fban|instagram|line\/|gsa\/|twitter|linkedin|snapchat|micromessenger|whatsapp)\b/.test(ua);

  return {
    isIOS,
    isAndroid,
    isInIframe,
    isInAppBrowser,
    isSamsungBrowser,
    isFirefox,
  };
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const env = detectEnvironment();

  useEffect(() => {
    const update = () => setTick((t) => t + 1);
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = deferredPromptGlobal;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      installedGlobal = true;
      deferredPromptGlobal = null;
      notifyListeners();
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPromptGlobal),
    isInstalled: installedGlobal,
    ...env,
    install,
  };
}
