import { describe, expect, it } from 'vitest';
import { PRODUCTS, getProduct } from './products';
import { buildFrameUrl, slotsForWindow } from './windows';

describe('windows', () => {
  const end = Date.UTC(2026, 11, 25, 14, 43); // 09:43 Perú

  it('modo 3h genera 18 slots semiabiertos (fin-3h, fin]', () => {
    const slots = slotsForWindow(end, '3h');
    expect(slots).toHaveLength(18);
    expect(slots[0]).toBe(Date.UTC(2026, 11, 25, 11, 50));
    expect(slots[17]).toBe(Date.UTC(2026, 11, 25, 14, 40));
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i] - slots[i - 1]).toBe(10 * 60 * 1000);
    }
  });

  it('modo 24h genera 72 slots cada 20 min en la ventana (fin-24h, fin]', () => {
    const slots = slotsForWindow(end, '24h');
    expect(slots).toHaveLength(72);
    expect(slots[0]).toBe(Date.UTC(2026, 11, 24, 15, 0));
    expect(slots[71]).toBe(Date.UTC(2026, 11, 25, 14, 40));
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i] - slots[i - 1]).toBe(20 * 60 * 1000);
    }
    // El primero cumple (fin-24h, fin]: fin-24h = 24/12 14:40 UTC.
    expect(slots[0]).toBeGreaterThan(Date.UTC(2026, 11, 24, 14, 40));
  });

  it('modo 24h ancla el paso de 20 min al fin aunque termine en minuto impar', () => {
    const slots = slotsForWindow(Date.UTC(2026, 11, 25, 14, 36), '24h'); // fin 14:30 UTC
    expect(slots[71]).toBe(Date.UTC(2026, 11, 25, 14, 30));
    expect(slots[70]).toBe(Date.UTC(2026, 11, 25, 14, 10));
    expect(slots[0]).toBe(Date.UTC(2026, 11, 24, 14, 50));
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i] - slots[i - 1]).toBe(20 * 60 * 1000);
    }
  });

  it('construye las URLs exactas de los 6 productos', () => {
    expect(buildFrameUrl(getProduct('Per'), Date.UTC(2026, 11, 25, 13, 30))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/Per/PerC13CP202612251330.jpg',
    );
    expect(buildFrameUrl(getProduct('NPe'), Date.UTC(2026, 11, 25, 13, 40))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/NPe/NPeC13CP202612251340.jpg',
    );
    expect(buildFrameUrl(getProduct('CPe'), Date.UTC(2026, 11, 25, 14, 0))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/CPe/CPeC13CP202612251400.jpg',
    );
    expect(buildFrameUrl(getProduct('SPe'), Date.UTC(2026, 11, 25, 14, 0))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/SPe/SPeC13CP202612251400.jpg',
    );
    expect(buildFrameUrl(getProduct('Sud'), Date.UTC(2026, 11, 25, 13, 40))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/Sud/SudC13CP202612251340.jpg',
    );
    expect(buildFrameUrl(getProduct('Fdk'), Date.UTC(2026, 11, 25, 14, 0))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/Fdk/FdkC13CP202612251400.jpg',
    );
  });

  it('rellena con ceros mes, día, hora y minuto', () => {
    expect(buildFrameUrl(getProduct('Per'), Date.UTC(2026, 0, 5, 4, 0))).toBe(
      'https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/Per/PerC13CP202601050400.jpg',
    );
  });

  it('lista los 6 productos en orden', () => {
    expect(PRODUCTS.map((p) => p.name)).toEqual([
      'Perú',
      'Perú Norte',
      'Perú Centro',
      'Perú Sur',
      'Sudamérica',
      'Planeta',
    ]);
  });
});
