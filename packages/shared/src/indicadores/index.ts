import Decimal from 'decimal.js';
import { dinero, esCero, type ValorDinero } from '../dinero';

/** Catálogo de indicadores (ARCHITECTURE §7). */
export const CODIGOS_INDICADOR = [
  'DOLAR_OFICIAL_COMPRA',
  'DOLAR_OFICIAL_VENTA',
  'DOLAR_MEP_COMPRA',
  'DOLAR_MEP_VENTA',
  'DOLAR_CCL_COMPRA',
  'DOLAR_CCL_VENTA',
  'IPC_MENSUAL',
] as const;
export type CodigoIndicador = (typeof CODIGOS_INDICADOR)[number];

export const esCodigoIndicador = (valor: string): valor is CodigoIndicador =>
  (CODIGOS_INDICADOR as readonly string[]).includes(valor);

/** Precisión con la que se guardan los indicadores: Decimal(18, 6). */
const DECIMALES_INDICADOR = 6;
const a6 = (d: Decimal) => {
  const r = d.toDecimalPlaces(DECIMALES_INDICADOR, Decimal.ROUND_HALF_UP);
  return r.isZero() ? '0' : r.toFixed();
};
const a2 = (d: Decimal) => {
  const r = d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return r.isZero() ? '0.00' : r.toFixed(2);
};

/**
 * Brecha de un dólar paralelo contra el oficial, en %: brecha('1663', '1625') → "2.34".
 * Se calcula sobre la venta (lo que paga quien compra dólares). null si el oficial es cero.
 */
export function brecha(paralelo: ValorDinero, oficial: ValorDinero): string | null {
  if (esCero(oficial)) return null;
  return a2(dinero(paralelo).dividedBy(dinero(oficial)).minus(1).times(100));
}

/**
 * Inflación mensual en % a partir de dos niveles consecutivos del índice (IPC base
 * dic-2016 del INDEC): (actual / anterior − 1) × 100, con 6 decimales.
 * inflacionDesdeIndices('12785.9321', '12514.1508') → "2.171792".
 */
export function inflacionDesdeIndices(actual: ValorDinero, anterior: ValorDinero): string {
  if (esCero(anterior)) throw new RangeError('El índice anterior no puede ser cero');
  return a6(dinero(actual).dividedBy(dinero(anterior)).minus(1).times(100));
}

/**
 * Inflación acumulada en % componiendo las mensuales (en %):
 * (Π (1 + m/100) − 1) × 100, con 2 decimales. Lista vacía → "0.00".
 * inflacionAcumulada(['2', '3']) → "5.06".
 */
export function inflacionAcumulada(mensuales: ValorDinero[]): string {
  const factor = mensuales.reduce<Decimal>(
    (acc, m) => acc.times(dinero(m).dividedBy(100).plus(1)),
    dinero(1),
  );
  return a2(factor.minus(1).times(100));
}

/** Diferencia en puntos porcentuales entre dos tasas (en %), con 2 decimales: 2.2 vs 1.9 → "0.30". */
export function diferenciaEnPuntos(actual: ValorDinero, anterior: ValorDinero): string {
  return a2(dinero(actual).minus(dinero(anterior)));
}

/** Normaliza un valor numérico externo a string con hasta 6 decimales (para Decimal(18, 6)). */
export function valorIndicador(valor: ValorDinero): string {
  return a6(dinero(valor));
}
