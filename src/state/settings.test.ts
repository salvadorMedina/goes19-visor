import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  LEGACY_SETTINGS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  resolveTheme,
  saveSettings,
} from './settings';

describe('settings', () => {
  it('devuelve defaults (3 horas) si no hay nada guardado o está corrupto', () => {
    localStorage.clear();
    expect(DEFAULT_SETTINGS.mode).toBe('3h');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem(SETTINGS_STORAGE_KEY, '{no-json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('guarda y carga la configuración en v2, respetando el modo elegido', () => {
    localStorage.clear();
    saveSettings({ productId: 'Per', mode: '24h', theme: 'dark', speed: 4 });
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toContain('"mode":"24h"');
    expect(loadSettings()).toEqual({ productId: 'Per', mode: '24h', theme: 'dark', speed: 4 });
  });

  it('ignora campos inválidos y conserva los válidos', () => {
    localStorage.clear();
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ productId: 'XXX', mode: '3h', theme: 'neon', speed: 2 }),
    );
    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, mode: '3h', speed: 2 });
  });

  it('migra v1 una sola vez: conserva tema y velocidad, reinicia el modo a 3 horas y cae a Perú', () => {
    localStorage.clear();
    localStorage.setItem(
      LEGACY_SETTINGS_STORAGE_KEY,
      JSON.stringify({ productId: 'SPe', mode: '24h', theme: 'light', speed: 2 }),
    );
    expect(loadSettings()).toEqual({ productId: 'Per', mode: '3h', theme: 'light', speed: 2 });

    // Una vez guardado en v2, si el usuario elige 24 h se respeta.
    saveSettings({ productId: 'Per', mode: '24h', theme: 'light', speed: 2 });
    expect(loadSettings().mode).toBe('24h');
  });

  it('prefiere v2 sobre v1 si existen ambas y descarta regiones viejas', () => {
    localStorage.clear();
    localStorage.setItem(
      LEGACY_SETTINGS_STORAGE_KEY,
      JSON.stringify({ productId: 'NPe', mode: '24h', theme: 'dark', speed: 4 }),
    );
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ productId: 'Sud', mode: '24h', theme: 'dark', speed: 1 }),
    );
    expect(loadSettings()).toEqual({ productId: 'Per', mode: '24h', theme: 'dark', speed: 1 });
  });

  it('resuelve el tema automático según el sistema', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});
