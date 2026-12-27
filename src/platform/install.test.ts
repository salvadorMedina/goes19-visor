import { describe, expect, it } from 'vitest';
import { detectInstall, isPhoneEnvironment } from './install';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1',
  iphoneFirefox:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/131.0 Mobile/15E148 Safari/605.1.15',
  iphoneEdge:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/130.0 Version/18.0 Mobile/15E148 Safari/604.1',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  androidSamsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
  androidFirefox:
    'Mozilla/5.0 (Android 14; Mobile; rv:131.0) Gecko/131.0 Firefox/131.0',
  androidEdge:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 EdgA/130.0.0.0',
  desktopChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
};

describe('detectInstall', () => {
  it('detecta iPhone y su navegador', () => {
    expect(detectInstall({ userAgent: UA.iphoneSafari })).toEqual({ platform: 'ios', browser: 'safari' });
    expect(detectInstall({ userAgent: UA.iphoneChrome })).toEqual({ platform: 'ios', browser: 'chrome' });
    expect(detectInstall({ userAgent: UA.iphoneFirefox })).toEqual({ platform: 'ios', browser: 'other' });
    expect(detectInstall({ userAgent: UA.iphoneEdge })).toEqual({ platform: 'ios', browser: 'other' });
  });

  it('detecta Android y su navegador', () => {
    expect(detectInstall({ userAgent: UA.androidChrome })).toEqual({ platform: 'android', browser: 'chrome' });
    expect(detectInstall({ userAgent: UA.androidSamsung })).toEqual({ platform: 'android', browser: 'samsung' });
    expect(detectInstall({ userAgent: UA.androidFirefox })).toEqual({ platform: 'android', browser: 'firefox' });
    expect(detectInstall({ userAgent: UA.androidEdge })).toEqual({ platform: 'android', browser: 'edge' });
    expect(detectInstall({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Mobile' })).toEqual({
      platform: 'android',
      browser: 'other',
    });
  });

  it('devuelve other en escritorio o UA desconocido', () => {
    expect(detectInstall({ userAgent: UA.desktopChrome })).toEqual({ platform: 'other', browser: 'other' });
    expect(detectInstall({ userAgent: '' })).toEqual({ platform: 'other', browser: 'other' });
  });
});

describe('isPhoneEnvironment', () => {
  const phone = {
    userAgent: UA.androidChrome,
    touch: true,
    pointerCoarse: true,
    screenMin: 390,
    standalone: false,
  };

  it('acepta un teléfono táctil no instalado', () => {
    expect(isPhoneEnvironment(phone)).toBe(true);
  });

  it('rechaza tablets (lado menor > 600), escritorio, standalone y APK', () => {
    expect(isPhoneEnvironment({ ...phone, screenMin: 768 })).toBe(false);
    expect(isPhoneEnvironment({ ...phone, pointerCoarse: false })).toBe(false);
    expect(isPhoneEnvironment({ ...phone, touch: false })).toBe(false);
    expect(isPhoneEnvironment({ ...phone, screenMin: 0 })).toBe(false);
    expect(isPhoneEnvironment({ ...phone, standalone: true })).toBe(false);
    expect(isPhoneEnvironment({ ...phone, native: true })).toBe(false);
  });
});
