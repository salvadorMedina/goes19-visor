import { describe, expect, it } from 'vitest';
import { getInstallGuide, getInstallGuides } from './installGuides';

describe('installGuides', () => {
  it('cubre los navegadores pedidos en Android e iPhone', () => {
    expect(getInstallGuides('android').map((g) => g.label)).toEqual([
      'Chrome',
      'Samsung Internet',
      'Firefox',
      'Edge',
      'Otro',
    ]);
    expect(getInstallGuides('ios').map((g) => g.label)).toEqual(['Safari', 'Chrome', 'Otro']);
  });

  it('todas las guías tienen pasos, maqueta y texto alternativo', () => {
    for (const platform of ['android', 'ios', 'other'] as const) {
      for (const guide of getInstallGuides(platform)) {
        expect(guide.steps.length).toBeGreaterThanOrEqual(3);
        expect(guide.mock).toBeTruthy();
        expect(guide.caption.length).toBeGreaterThan(3);
      }
    }
  });

  it('cae a "Otro" si el navegador no existe en la plataforma', () => {
    expect(getInstallGuide('ios', 'samsung').browser).toBe('other');
    expect(getInstallGuide('android', 'safari').browser).toBe('other');
    expect(getInstallGuide('android', 'chrome').key).toBe('android-chrome');
    expect(getInstallGuide('ios', 'safari').key).toBe('ios-safari');
  });
});
