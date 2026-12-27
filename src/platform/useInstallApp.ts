import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  detectInstall,
  isPhoneEnvironment,
  readInstallEnvironment,
  type InstallBrowser,
  type InstallPlatform,
} from './install';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPromptOutcome = 'accepted' | 'dismissed' | 'unavailable';

export interface InstallAppState {
  visible: boolean;
  platform: InstallPlatform;
  browser: InstallBrowser;
  canPrompt: boolean;
  installed: boolean;
  promptInstall: () => Promise<InstallPromptOutcome>;
}

/**
 * Estado de instalación PWA: visibilidad del botón (solo teléfonos, no instalada),
 * plataforma/navegador detectados y captura de `beforeinstallprompt` para el botón nativo.
 */
export function useInstallApp(): InstallAppState {
  const env = readInstallEnvironment();
  const detection = detectInstall(env);
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(env.standalone);

  useEffect(() => {
    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplay = () => {
      if (media?.matches) setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    media?.addEventListener?.('change', handleDisplay);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
      media?.removeEventListener?.('change', handleDisplay);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<InstallPromptOutcome> => {
    const event = promptEvent;
    if (!event) return 'unavailable';
    setPromptEvent(null);
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [promptEvent]);

  const native = Capacitor.isNativePlatform();
  return {
    visible: isPhoneEnvironment({ ...env, native }) && !installed,
    platform: detection.platform,
    browser: detection.browser,
    canPrompt: promptEvent !== null && !installed,
    installed,
    promptInstall,
  };
}
