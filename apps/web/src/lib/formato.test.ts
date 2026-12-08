import { describe, expect, it } from 'vitest';
import { montoCompacto, montoLegible, porcentajeRedondo } from './formato';

const s = (t: string) => t.replace(/\u00a0/g, ' ');

describe('montoCompacto', () => {
  it('abrevia millones y miles', () => {
    expect(s(montoCompacto('1250000.00', 'ARS'))).toBe('$ 1,3 M');
    expect(s(montoCompacto('1200000', 'ARS'))).toBe('$ 1,2 M');
    expect(s(montoCompacto('850400.50', 'ARS'))).toBe('$ 850 mil');
    expect(s(montoCompacto('950.40', 'USD'))).toBe('US$ 950');
    expect(s(montoCompacto('-2000', 'ARS'))).toBe('-$ 2 mil');
    expect(s(montoCompacto(0, 'ARS'))).toBe('$ 0');
  });

  it('porcentaje redondo', () => {
    expect(s(porcentajeRedondo('46.51'))).toBe('47 %');
    expect(s(porcentajeRedondo('-12.20'))).toBe('-12 %');
  });
});

describe('montoLegible', () => {
  it('sin centavos si es redondo, con centavos si los tiene', () => {
    expect(s(montoLegible('15000.00', 'ARS'))).toBe('$ 15.000');
    expect(s(montoLegible('15000.5', 'ARS'))).toBe('$ 15.000,50');
    expect(s(montoLegible('-2500', 'USD'))).toBe('-US$ 2.500');
    expect(s(montoLegible('2485000.00', 'ARS', { signo: true }))).toBe('+$ 2.485.000');
  });
});
