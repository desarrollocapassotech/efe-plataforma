import type { ONResumida } from '@efe/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  conSimbolo,
  enAnios,
  ordenarONs,
  plazoTexto,
  porcentaje,
  supuestosDe,
  tickersDe,
} from './formato';

const on = (ticker: string, tir: string | null, vto: string, dur: string | null) =>
  ({
    ticker,
    fechaVencimiento: vto,
    analisis: { tir, durationModificada: dur },
  }) as unknown as ONResumida;

describe('formato de ONs', () => {
  it('muestra montos, porcentajes y años en formato argentino', () => {
    expect(conSimbolo('1234.5', 'USD')).toBe('US$ 1.234,50');
    expect(conSimbolo('98.5', 'DOLAR_LINKED')).toBe('US$ 98,50');
    expect(conSimbolo('1500', 'ARS')).toBe('$ 1.500,00');
    expect(porcentaje('8.256')).toBe('8,26%');
    expect(porcentaje(null)).toBe('—');
    expect(enAnios('2.3')).toBe('2,30 años');
    expect(enAnios(null)).toBe('—');
  });

  it('dice cuánto falta para el vencimiento', () => {
    expect(plazoTexto('2026-12-18', '2026-12-30')).toBe('Vence en 12 días');
    expect(plazoTexto('2026-12-18', '2027-08-18')).toBe('Vence en 8 meses');
    expect(plazoTexto('2026-12-18', '2031-12-18')).toBe('Vence en 5 años');
    expect(plazoTexto('2026-12-18', '2026-12-18')).toBe('Vencida');
  });

  it('lee los tickers a comparar sin repetir y hasta tres', () => {
    expect(tickersDe('ymcxo, TLCMO,ymcxo,,PNDCO,MGCHO')).toEqual(['YMCXO', 'TLCMO', 'PNDCO']);
    expect(tickersDe(null)).toEqual([]);
  });

  it('ordena por TIR, vencimiento o duration, con las que no tienen dato al final', () => {
    const lista = [
      on('A', '7.5', '2029-01-01', '2.1'),
      on('B', null, '2027-01-01', null),
      on('C', '10.2', '2028-01-01', '1.4'),
    ];
    expect(ordenarONs(lista, 'TIR').map((o) => o.ticker)).toEqual(['C', 'A', 'B']);
    expect(ordenarONs(lista, 'VENCIMIENTO').map((o) => o.ticker)).toEqual(['B', 'C', 'A']);
    expect(ordenarONs(lista, 'DURATION').map((o) => o.ticker)).toEqual(['C', 'A', 'B']);
  });

  it('agrega los supuestos de tasa variable y dólar linked', () => {
    expect(supuestosDe({ monedaEmision: 'USD', tipoTasa: 'FIJA' })).toHaveLength(6);
    const dl = supuestosDe({ monedaEmision: 'DOLAR_LINKED', tipoTasa: 'VARIABLE' });
    expect(dl).toHaveLength(8);
    expect(dl.join(' ')).toMatch(/dólar oficial/);
  });
});
