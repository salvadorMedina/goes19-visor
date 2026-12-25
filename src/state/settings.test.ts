import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, resolveTheme, saveSettings } from './settings';

describe('settings', () => {
  it('devuelve defaults si no hay nada guardado o está corrupto', () => {
    localStorage.clear();
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem('goes19-settings-v1', '{no-json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('guarda y carga la configuración', () => {
    localStorage.clear();
    saveSettings({ productId: 'NPe', mode: '3h', theme: 'dark', speed: 4 });
    expect(loadSettings()).toEqual({ productId: 'NPe', mode: '3h', theme: 'dark', speed: 4 });
  });

  it('ignora campos inválidos y conserva los válidos', () => {
    localStorage.clear();
    localStorage.setItem(
      'goes19-settings-v1',
      JSON.stringify({ productId: 'XXX', mode: '3h', theme: 'neon', speed: 2 }),
    );
    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, mode: '3h', speed: 2 });
  });

  it('resuelve el tema automático según el sistema', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});
