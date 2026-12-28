import { describe, expect, it } from 'vitest';
import { CORTES_LIQUIDEZ_USD, montoCorto, nivelLiquidez, nivelParidad } from './niveles';

describe('nivelParidad', () => {
  it('menos de 100 es baja, de 100 a 103 a la par y más de 103 alta', () => {
    expect(nivelParidad('87.12')).toBe('BAJA');
    expect(nivelParidad('99.99')).toBe('BAJA');
    expect(nivelParidad('100.00')).toBe('A_LA_PAR');
    expect(nivelParidad('101.87')).toBe('A_LA_PAR');
    expect(nivelParidad('103.00')).toBe('A_LA_PAR');
    expect(nivelParidad('103.01')).toBe('ALTA');
  });

  it('sin paridad no hay etiqueta', () => {
    expect(nivelParidad(null)).toBeNull();
    expect(nivelParidad(undefined)).toBeNull();
  });
});

describe('nivelLiquidez', () => {
  it('clasifica el volumen en dólares con los cortes', () => {
    expect(nivelLiquidez('0', 'USD')).toBe('BAJA');
    expect(nivelLiquidez('249999.99', 'USD')).toBe('BAJA');
    expect(nivelLiquidez(CORTES_LIQUIDEZ_USD.media, 'USD')).toBe('MEDIA');
    expect(nivelLiquidez('639430.50', 'USD')).toBe('MEDIA');
    expect(nivelLiquidez(CORTES_LIQUIDEZ_USD.alta, 'USD')).toBe('MEDIA');
    expect(nivelLiquidez('1000000.01', 'USD')).toBe('ALTA');
  });

  it('en pesos usa sus propios cortes', () => {
    expect(nivelLiquidez('9999999.99', 'ARS')).toBe('BAJA');
    expect(nivelLiquidez('10000000', 'ARS')).toBe('MEDIA');
    expect(nivelLiquidez('50000000', 'ARS')).toBe('MEDIA');
    expect(nivelLiquidez('50000000.01', 'ARS')).toBe('ALTA');
  });

  it('sin volumen no hay etiqueta', () => {
    expect(nivelLiquidez(null, 'USD')).toBeNull();
    expect(nivelLiquidez(undefined, 'ARS')).toBeNull();
  });
});

describe('montoCorto', () => {
  it('abrevia miles y millones', () => {
    expect(montoCorto('39430.52')).toBe('39,4 mil');
    expect(montoCorto('1250000')).toBe('1,25 M');
    expect(montoCorto('850.4')).toBe('850');
    expect(montoCorto('0')).toBe('0');
  });
});
