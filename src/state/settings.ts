import { DEFAULT_PRODUCT_ID, isProductId, type ProductId } from '../domain/products';
import type { Mode } from '../domain/windows';
import { SPEEDS, type Speed } from '../domain/player';

export type ThemePreference = 'auto' | 'light' | 'dark';

export interface Settings {
  productId: ProductId;
  mode: Mode;
  theme: ThemePreference;
  speed: Speed;
}

export const SETTINGS_STORAGE_KEY = 'goes19-settings-v1';

export const DEFAULT_SETTINGS: Settings = {
  productId: DEFAULT_PRODUCT_ID,
  mode: '24h',
  theme: 'auto',
  speed: 1,
};

function isTheme(value: unknown): value is ThemePreference {
  return value === 'auto' || value === 'light' || value === 'dark';
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
    const data = parsed as Partial<Record<keyof Settings, unknown>>;
    return {
      productId: isProductId(data.productId) ? data.productId : DEFAULT_SETTINGS.productId,
      mode: data.mode === '3h' || data.mode === '24h' ? data.mode : DEFAULT_SETTINGS.mode,
      theme: isTheme(data.theme) ? data.theme : DEFAULT_SETTINGS.theme,
      speed: (SPEEDS as readonly unknown[]).includes(data.speed)
        ? (data.speed as Speed)
        : DEFAULT_SETTINGS.speed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Almacenamiento no disponible (modo privado, cuota); se ignora.
  }
}

export function resolveTheme(theme: ThemePreference, prefersDark: boolean): 'light' | 'dark' {
  if (theme === 'auto') return prefersDark ? 'dark' : 'light';
  return theme;
}
