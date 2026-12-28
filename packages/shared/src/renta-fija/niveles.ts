import Decimal from 'decimal.js';
import { formatearDecimal } from './index';

/**
 * Etiquetas que acompañan a la paridad y al volumen operado en el listado de ONs (pedido de
 * Elías del 28/12/2026, como en la tabla de referencia que mandó). Los cortes están acá para
 * cambiarlos en un solo lugar.
 */

export const NIVELES_PARIDAD = ['BAJA', 'A_LA_PAR', 'ALTA'] as const;
export type NivelParidad = (typeof NIVELES_PARIDAD)[number];

/** Paridad en %: menos de 100 es baja, de 100 a 103 (inclusive) es a la par y más de 103, alta. */
export const CORTES_PARIDAD = Object.freeze({ desde: '100', hasta: '103' });

export const ETIQUETAS_NIVEL_PARIDAD: Readonly<Record<NivelParidad, string>> = Object.freeze({
  BAJA: 'Paridad baja',
  A_LA_PAR: 'A la par',
  ALTA: 'Paridad alta',
});

export function nivelParidad(paridad: string | null | undefined): NivelParidad | null {
  if (paridad === null || paridad === undefined || paridad === '') return null;
  const p = new Decimal(paridad);
  if (p.lt(CORTES_PARIDAD.desde)) return 'BAJA';
  if (p.lte(CORTES_PARIDAD.hasta)) return 'A_LA_PAR';
  return 'ALTA';
}

export const NIVELES_LIQUIDEZ = ['BAJA', 'MEDIA', 'ALTA'] as const;
export type NivelLiquidez = (typeof NIVELES_LIQUIDEZ)[number];

/**
 * Volumen operado en el día, en dólares (Elías, 28/12/2026): menos de USD 10.000 es liquidez
 * baja, de USD 10.000 a USD 40.000 media y más de USD 40.000 alta. Salen de repartir en tercios
 * el volumen de un día de las 106 ONs con precio; conviene revisarlos con más días de datos.
 */
export const CORTES_LIQUIDEZ_USD = Object.freeze({ media: '10000', alta: '40000' });

/**
 * Volumen operado en el día, en pesos (la especie en pesos de la ON). PROPUESTA del 28/12/2026
 * con el mismo criterio de tercios sobre el volumen del 21/12 de las 106 ONs: menos de
 * $ 35 millones baja, de $ 35 a $ 180 millones media y más, alta. Espera el ok de Elías.
 */
export const CORTES_LIQUIDEZ_ARS = Object.freeze({ media: '35000000', alta: '180000000' });

export const ETIQUETAS_NIVEL_LIQUIDEZ: Readonly<Record<NivelLiquidez, string>> = Object.freeze({
  BAJA: 'Liquidez baja',
  MEDIA: 'Liquidez media',
  ALTA: 'Liquidez alta',
});

/** Nivel con los cortes de la moneda del monto. null si no hay volumen. */
export function nivelLiquidez(
  montoOperado: string | null | undefined,
  moneda: 'USD' | 'ARS',
): NivelLiquidez | null {
  if (montoOperado === null || montoOperado === undefined || montoOperado === '') return null;
  const cortes = moneda === 'USD' ? CORTES_LIQUIDEZ_USD : CORTES_LIQUIDEZ_ARS;
  const m = new Decimal(montoOperado);
  if (m.lt(cortes.media)) return 'BAJA';
  if (m.lte(cortes.alta)) return 'MEDIA';
  return 'ALTA';
}

/**
 * Monto operado corto para una celda: "39,4 mil", "1,25 M", "850". Es para leer de un
 * vistazo; el monto exacto sigue guardado como string.
 */
export function montoCorto(monto: string): string {
  const m = new Decimal(monto);
  if (m.abs().gte(1_000_000)) return `${formatearDecimal(m.div(1_000_000).toString(), 2)} M`;
  if (m.abs().gte(1_000)) return `${formatearDecimal(m.div(1_000).toString(), 1)} mil`;
  return formatearDecimal(m.toString(), 0);
}
