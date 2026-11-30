import { describe, expect, it } from 'vitest';
import {
  brecha,
  diferenciaEnPuntos,
  esCodigoIndicador,
  inflacionAcumulada,
  inflacionDesdeIndices,
  valorIndicador,
} from './index';

describe('indicadores', () => {
  it('brecha sobre el oficial, con 2 decimales', () => {
    expect(brecha('1663', '1625')).toBe('2.34');
    expect(brecha('1754.5', '1625')).toBe('7.97');
    expect(brecha('1500', '1625')).toBe('-7.69');
    expect(brecha('1625', '1625')).toBe('0.00');
    expect(brecha('1000', '0')).toBeNull();
  });

  it('inflación mensual desde dos niveles del índice (datos reales del INDEC)', () => {
    // Septiembre → octubre 2026: el INDEC publica 2,2 % (redondeado a 1 decimal).
    expect(inflacionDesdeIndices('12785.9321', '12514.1508')).toBe('2.171792');
    expect(inflacionDesdeIndices('100', '100')).toBe('0');
    expect(() => inflacionDesdeIndices('100', '0')).toThrow(RangeError);
  });

  it('inflación acumulada componiendo las mensuales', () => {
    expect(inflacionAcumulada(['2', '3'])).toBe('5.06');
    expect(inflacionAcumulada(['2.2'])).toBe('2.20');
    expect(inflacionAcumulada([])).toBe('0.00');
    // 12 meses de 2 % ≈ 26,82 % (no 24 %).
    expect(inflacionAcumulada(Array<string>(12).fill('2'))).toBe('26.82');
  });

  it('diferencia en puntos entre tasas', () => {
    expect(diferenciaEnPuntos('2.2', '1.9')).toBe('0.30');
    expect(diferenciaEnPuntos('1.7', '2.1')).toBe('-0.40');
  });

  it('valores externos a 6 decimales y catálogo', () => {
    expect(valorIndicador(1660.5)).toBe('1660.5');
    expect(valorIndicador('1749.510000')).toBe('1749.51');
    expect(valorIndicador('0.1234567')).toBe('0.123457');
    expect(esCodigoIndicador('DOLAR_MEP_VENTA')).toBe(true);
    expect(esCodigoIndicador('DOLAR_BLUE_VENTA')).toBe(false);
  });
});
