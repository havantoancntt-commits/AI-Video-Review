import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const UPDATE_POLL_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const MIN_CHECK_GAP_MS = 30 * 1000; // debounce rapid tab switches

/**
 * Automatic background PWA registration & cross-device update synchronizer.
 * Uses the framework-agnostic virtual:pwa-register entry to guarantee a single React instance.
 */
export function usePWAAutoUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const lastCheckAtRef = useRef<number>(0);

  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateChecking, setUpdateChecking] = useState(false);

  const checkForUpdate = useCallback(async (force = false) => {
    const reg = registrationRef.current;
    if (!reg || typeof navigator === 'undefined' || !navigator.onLine) return;
    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < MIN_CHECK_GAP_MS) return;
    lastCheckAtRef.current = now;
    setUpdateChecking(true);
    try {
      await reg.update();
    } catch {
      // Silent background check failure (e.g., transient network drop)
    } finally {
      setUpdateChecking(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onOfflineReady() {
        setOfflineReady(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        registrationRef.current = registration;
        lastCheckAtRef.current = Date.now();
      },
      onRegisterError() {
        // Ignore in restricted sandbox environments where ServiceWorker is disabled
      },
    });
    updateFnRef.current = updateSW;

    const intervalId = window.setInterval(() => {
      void checkForUpdate(false);
    }, UPDATE_POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    };
    const handleOnline = () => {
      void checkForUpdate(true);
    };

    const hadController = Boolean(navigator.serviceWorker?.controller);
    const handleControllerChange = () => {
      if (!hadController) return;
      // Prompt cleanly rather than force-killing an active video recording/export session
      setNeedRefresh(true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, [checkForUpdate]);

  // Brief confirmation auto-dismiss for offline-ready toast
  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => {
      setOfflineReady(false);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [offlineReady]);

  const applyUpdate = useCallback(async () => {
    try {
      if (updateFnRef.current && registrationRef.current?.waiting) {
        await updateFnRef.current(true);
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
  }, []);

  return {
    needRefresh,
    offlineReady,
    updateChecking,
    applyUpdate,
    dismissUpdate,
    checkForUpdate,
  };
}
