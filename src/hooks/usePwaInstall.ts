import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __komaInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? (window.__komaInstallPrompt ?? null) : null
  );
  const [installed, setInstalled] = useState<boolean>(isRunningStandalone);

  useEffect(() => {
    const syncFromWindow = () => {
      if (window.__komaInstallPrompt) {
        setDeferredPrompt(window.__komaInstallPrompt);
      }
    };

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__komaInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__komaInstallPrompt = null;
      setInstalled(true);
      setDeferredPrompt(null);
    };

    syncFromWindow();
    window.addEventListener('koma-install-ready', syncFromWindow);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('koma-install-ready', syncFromWindow);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    const activePrompt = deferredPrompt ?? window.__komaInstallPrompt ?? null;
    if (!activePrompt) return false;
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    window.__komaInstallPrompt = null;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      setInstalled(true);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    installed,
    canPromptInstall: !installed && Boolean(deferredPrompt),
    promptInstall,
  };
}
