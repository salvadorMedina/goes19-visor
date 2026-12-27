export type InstallPlatform = 'android' | 'ios' | 'other';
export type InstallBrowser = 'chrome' | 'samsung' | 'firefox' | 'edge' | 'safari' | 'other';

export interface InstallEnvironment {
  userAgent: string;
  touch: boolean;
  pointerCoarse: boolean;
  screenMin: number;
  standalone: boolean;
  /** true dentro del APK de Capacitor (ahí ya es una app instalada). */
  native?: boolean;
}

export interface InstallDetection {
  platform: InstallPlatform;
  browser: InstallBrowser;
}

/** Detecta sistema y navegador a partir del user-agent para preseleccionar los pasos. */
export function detectInstall(env: Pick<InstallEnvironment, 'userAgent'>): InstallDetection {
  const ua = env.userAgent;
  if (/iPhone|iPod/i.test(ua)) {
    if (/CriOS/i.test(ua)) return { platform: 'ios', browser: 'chrome' };
    if (/FxiOS|EdgiOS/i.test(ua)) return { platform: 'ios', browser: 'other' };
    if (/Safari/i.test(ua)) return { platform: 'ios', browser: 'safari' };
    return { platform: 'ios', browser: 'other' };
  }
  if (/Android/i.test(ua)) {
    if (/SamsungBrowser/i.test(ua)) return { platform: 'android', browser: 'samsung' };
    if (/EdgA|Edg\//i.test(ua)) return { platform: 'android', browser: 'edge' };
    if (/Firefox|FxiOS/i.test(ua)) return { platform: 'android', browser: 'firefox' };
    if (/Chrome|CriOS/i.test(ua)) return { platform: 'android', browser: 'chrome' };
    return { platform: 'android', browser: 'other' };
  }
  return { platform: 'other', browser: 'other' };
}

/**
 * El botón de instalar solo se muestra en teléfonos táctiles (lado menor ≤ 600 px),
 * que no estén ya instalados (standalone) ni dentro del APK.
 */
export function isPhoneEnvironment(env: InstallEnvironment): boolean {
  return (
    env.touch &&
    env.pointerCoarse &&
    env.screenMin > 0 &&
    env.screenMin <= 600 &&
    !env.standalone &&
    !env.native
  );
}

export function readInstallEnvironment(): InstallEnvironment {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const touch =
    typeof navigator !== 'undefined' && ((navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window);
  const pointerCoarse =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const screenMin =
    typeof window !== 'undefined' && window.screen
      ? Math.min(window.screen.width || 0, window.screen.height || 0)
      : 0;
  const standalone =
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
  return { userAgent: ua, touch, pointerCoarse, screenMin, standalone };
}
