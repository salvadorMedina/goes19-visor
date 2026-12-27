import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useInstallApp, type BeforeInstallPromptEvent } from './useInstallApp';

function installPromptEvent(outcome: 'accepted' | 'dismissed'): BeforeInstallPromptEvent {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as BeforeInstallPromptEvent;
  event.prompt = vi.fn(async () => {});
  event.userChoice = Promise.resolve({ outcome, platform: 'web' });
  return event;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useInstallApp', () => {
  it('en escritorio (jsdom) no muestra el botón y promptInstall devuelve unavailable', async () => {
    const { result } = renderHook(() => useInstallApp());
    expect(result.current.visible).toBe(false);
    expect(result.current.canPrompt).toBe(false);
    await expect(result.current.promptInstall()).resolves.toBe('unavailable');
  });

  it('captura beforeinstallprompt, instala si se acepta y oculta el botón', async () => {
    const { result } = renderHook(() => useInstallApp());
    const event = installPromptEvent('accepted');
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(result.current.canPrompt).toBe(true);

    let outcome = '';
    await act(async () => {
      outcome = await result.current.promptInstall();
    });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(outcome).toBe('accepted');
    expect(result.current.installed).toBe(true);
    expect(result.current.canPrompt).toBe(false);
    expect(result.current.visible).toBe(false);
  });

  it('si el usuario cancela el diálogo nativo devuelve dismissed y ya no puede reusar el evento', async () => {
    const { result } = renderHook(() => useInstallApp());
    const event = installPromptEvent('dismissed');
    act(() => {
      window.dispatchEvent(event);
    });
    let outcome = '';
    await act(async () => {
      outcome = await result.current.promptInstall();
    });
    expect(outcome).toBe('dismissed');
    expect(result.current.installed).toBe(false);
    expect(result.current.canPrompt).toBe(false);
    await expect(result.current.promptInstall()).resolves.toBe('unavailable');
  });

  it('appinstalled marca la app como instalada y descarta el prompt pendiente', () => {
    const { result } = renderHook(() => useInstallApp());
    act(() => {
      window.dispatchEvent(installPromptEvent('accepted'));
    });
    expect(result.current.canPrompt).toBe(true);
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(result.current.installed).toBe(true);
    expect(result.current.canPrompt).toBe(false);
    expect(result.current.visible).toBe(false);
  });
});
