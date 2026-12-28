import Decimal from 'decimal.js';
import { compararFechas, esFechaValida, type Fecha } from '../fechas';

/**
 * Cálculos de renta fija para el analizador de obligaciones negociables (Etapa 3).
 *
 * Convenciones (se muestran como supuestos en la web):
 * - Precios y flujos van **por cada 100 de valor nominal original (VN)**, como cotizan las ON
 *   en BYMA. Un flujo `{ interes: '4.25', amortizacion: '0' }` paga 4,25 por cada 100 VN.
 * - Días reales / 365 (act/365) para la TIR y los intereses corridos.
 * - Se calcula a la fecha de liquidación: la compra de hoy se liquida mañana (`fechaLiquidacion`).
 * - Los cronogramas pueden traer solo los pagos que faltan: el valor residual es la suma de
 *   las amortizaciones pendientes.
 * - La TIR es efectiva anual: Σ flujo / (1 + TIR)^(días/365) = precio.
 * - Supone que el emisor paga todo en fecha y que los cobros se reinvierten a la misma TIR.
 *   No incluye comisiones ni impuestos.
 * - Un pago con fecha igual a la de compra le corresponde al que vende.
 *
 * Los montos se calculan con Decimal. La TIR se busca con aritmética de punto flotante
 * (es una tasa, no plata) y se devuelve redondeada.
 */

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

/** Pago de una ON por cada 100 VN original. */
export interface FlujoBono {
  fecha: Fecha;
  interes: string;
  amortizacion: string;
}

export const FRECUENCIAS_PAGO_ON = [
  'MENSUAL',
  'TRIMESTRAL',
  'SEMESTRAL',
  'ANUAL',
  'AL_VENCIMIENTO',
] as const;
export type FrecuenciaPagoON = (typeof FRECUENCIAS_PAGO_ON)[number];

const MESES_POR_FRECUENCIA: Readonly<Record<FrecuenciaPagoON, number | null>> = Object.freeze({
  MENSUAL: 1,
  TRIMESTRAL: 3,
  SEMESTRAL: 6,
  ANUAL: 12,
  AL_VENCIMIENTO: null,
});

const MS_DIA = 86_400_000;

function aUtc(fecha: Fecha): number {
  if (!esFechaValida(fecha))
    throw new RangeError(`Fecha inválida (se espera YYYY-MM-DD): ${fecha}`);
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  return Date.UTC(a, m - 1, d);
}

/** Días corridos entre dos fechas (puede ser negativo). */
export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / MS_DIA);
}

/** Suma meses a una fecha manteniendo el día (31 → último día del mes si no existe). */
export function sumarMeses(fecha: Fecha, meses: number, diaDeseado?: number): Fecha {
  if (!Number.isInteger(meses)) throw new RangeError(`Cantidad de meses inválida: ${meses}`);
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const dia = Math.min(diaDeseado ?? d, ultimo);
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Flujos ordenados por fecha. */
export function ordenarFlujos<T extends FlujoBono>(flujos: readonly T[]): T[] {
  return [...flujos].sort((a, b) => compararFechas(a.fecha, b.fecha));
}

/** Pagos posteriores a la fecha (los que cobra quien compra ese día). */
export function flujosPendientes<T extends FlujoBono>(flujos: readonly T[], fecha: Fecha): T[] {
  return ordenarFlujos(flujos).filter((f) => compararFechas(f.fecha, fecha) > 0);
}

/**
 * Valor nominal que queda sin amortizar a la fecha, por cada 100 VN original: la suma de las
 * amortizaciones que faltan pagar (como el Excel de Flor). Así no hace falta cargar las cuotas
 * que ya se pagaron.
 */
export function valorResidual(flujos: readonly FlujoBono[], fecha: Fecha): string {
  const residual = flujos
    .filter((f) => compararFechas(f.fecha, fecha) > 0)
    .reduce((acc, f) => acc.plus(new D(f.amortizacion)), new D(0));
  return (residual.isNegative() ? new D(0) : residual).toFixed(4);
}

/**
 * Fecha en que se liquida una compra hecha hoy: el día siguiente (plazo 24 h), como calcula
 * Flor en su Excel (HOY() + 1). La TIR, la paridad y el valor técnico se calculan a esa fecha.
 */
export function fechaLiquidacion(hoy: Fecha): Fecha {
  const siguiente = new Date(aUtc(hoy) + MS_DIA);
  return siguiente.toISOString().slice(0, 10);
}

/**
 * Intereses devengados desde el último pago hasta la fecha, en proporción a los días del
 * período del próximo pago. Si el cronograma no trae el pago anterior (se cargan solo los que
 * faltan), el período empieza una frecuencia antes del próximo pago, sin ir antes de la
 * emisión. Sin pago anterior, frecuencia ni emisión no se puede calcular y da 0.
 */
export function interesesCorridos(
  flujos: readonly FlujoBono[],
  fechaEmision: Fecha | null,
  fecha: Fecha,
  frecuencia?: FrecuenciaPagoON | null,
): string {
  const ordenados = ordenarFlujos(flujos);
  const idx = ordenados.findIndex((f) => compararFechas(f.fecha, fecha) > 0);
  if (idx === -1) return '0.0000';
  const proximo = ordenados[idx]!;
  let inicio: Fecha | null = idx > 0 ? ordenados[idx - 1]!.fecha : null;
  if (!inicio) {
    const meses = frecuencia ? MESES_POR_FRECUENCIA[frecuencia] : null;
    const supuesto = meses ? sumarMeses(proximo.fecha, -meses) : null;
    inicio =
      supuesto && fechaEmision
        ? compararFechas(supuesto, fechaEmision) < 0
          ? fechaEmision
          : supuesto
        : (supuesto ?? fechaEmision);
  }
  if (!inicio) return '0.0000';
  const diasPeriodo = diasEntre(inicio, proximo.fecha);
  const diasCorridos = diasEntre(inicio, fecha);
  if (diasPeriodo <= 0 || diasCorridos <= 0) return '0.0000';
  return new D(proximo.interes).times(diasCorridos).dividedBy(diasPeriodo).toFixed(4);
}

/** Valor residual + intereses corridos: lo que "vale" la ON según sus condiciones. */
export function valorTecnico(
  flujos: readonly FlujoBono[],
  fechaEmision: Fecha | null,
  fecha: Fecha,
  frecuencia?: FrecuenciaPagoON | null,
): string {
  return new D(valorResidual(flujos, fecha))
    .plus(interesesCorridos(flujos, fechaEmision, fecha, frecuencia))
    .toFixed(4);
}

/** Precio / valor técnico, en %. null si el valor técnico es 0. */
export function paridad(precio: string, valorTecnicoActual: string): string | null {
  const vt = new D(valorTecnicoActual);
  if (vt.lte(0)) return null;
  return new D(precio).dividedBy(vt).times(100).toFixed(2);
}

interface FlujoNumerico {
  anios: number;
  monto: number;
}

function aNumericos(flujos: readonly FlujoBono[], fecha: Fecha): FlujoNumerico[] {
  return flujosPendientes(flujos, fecha)
    .map((f) => ({
      anios: diasEntre(fecha, f.fecha) / 365,
      monto: new D(f.interes).plus(f.amortizacion).toNumber(),
    }))
    .filter((f) => f.monto !== 0);
}

function valorPresente(flujos: readonly FlujoNumerico[], tasa: number): number {
  return flujos.reduce((acc, f) => acc + f.monto / Math.pow(1 + tasa, f.anios), 0);
}

/**
 * TIR efectiva anual (fracción: 0.085 = 8,5 %) de comprar al precio en la fecha y cobrar los
 * flujos pendientes. null si no hay flujos, el precio no es positivo o no hay solución entre
 * −99 % y 10.000 % anual.
 */
export function tirNumerica(
  precio: string,
  fecha: Fecha,
  flujos: readonly FlujoBono[],
): number | null {
  const p = new D(precio);
  if (!p.isFinite() || p.lte(0)) return null;
  const numericos = aNumericos(flujos, fecha);
  if (numericos.length === 0 || numericos.some((f) => f.monto < 0)) return null;
  const objetivo = p.toNumber();
  const f = (r: number) => valorPresente(numericos, r) - objetivo;
  let bajo = -0.99;
  let alto = 1;
  if (f(bajo) < 0) return null;
  while (f(alto) > 0) {
    alto *= 2;
    if (alto > 100) return null;
  }
  for (let i = 0; i < 200; i++) {
    const medio = (bajo + alto) / 2;
    if (f(medio) > 0) bajo = medio;
    else alto = medio;
    if (alto - bajo < 1e-12) break;
  }
  return (bajo + alto) / 2;
}

/** TIR en % con 2 decimales ("8.53"), o null. */
export function tir(precio: string, fecha: Fecha, flujos: readonly FlujoBono[]): string | null {
  const r = tirNumerica(precio, fecha, flujos);
  return r === null ? null : new D(r).times(100).toFixed(2);
}

/**
 * Duration de Macaulay (años, plazo promedio ponderado de los cobros descontados a la TIR)
 * y modificada (cuánto cambia el precio, en %, si la TIR sube un punto). null sin TIR.
 */
export function duration(
  precio: string,
  fecha: Fecha,
  flujos: readonly FlujoBono[],
): { macaulay: string; modificada: string } | null {
  const r = tirNumerica(precio, fecha, flujos);
  if (r === null) return null;
  const numericos = aNumericos(flujos, fecha);
  let pv = 0;
  let ponderado = 0;
  for (const f of numericos) {
    const v = f.monto / Math.pow(1 + r, f.anios);
    pv += v;
    ponderado += v * f.anios;
  }
  if (pv <= 0) return null;
  const macaulay = ponderado / pv;
  return {
    macaulay: new D(macaulay).toFixed(2),
    modificada: new D(macaulay / (1 + r)).toFixed(2),
  };
}

/** Interés + amortización de un pago (cada 100 de VN original). */
export function totalFlujo(flujo: Pick<FlujoBono, 'interes' | 'amortizacion'>): string {
  return new D(flujo.interes).plus(flujo.amortizacion).toFixed(4);
}

export interface AnalisisON {
  valorResidual: string;
  interesesCorridos: string;
  valorTecnico: string;
  /** null si no hay precio o valor técnico. */
  paridad: string | null;
  tir: string | null;
  durationMacaulay: string | null;
  durationModificada: string | null;
  proximoPago: FlujoBono | null;
  /** true si ya no quedan pagos (vencida o cancelada). */
  vencida: boolean;
}

/** Todo lo que muestra la ficha de una ON a una fecha, con el precio (o sin él). */
export function analizarON(params: {
  flujos: readonly FlujoBono[];
  fechaEmision: Fecha | null;
  /** Para los intereses corridos cuando el cronograma no trae el pago anterior. */
  frecuencia?: FrecuenciaPagoON | null;
  fecha: Fecha;
  precio: string | null;
}): AnalisisON {
  const { flujos, fechaEmision, frecuencia, fecha, precio } = params;
  const pendientes = flujosPendientes(flujos, fecha);
  const vt = valorTecnico(flujos, fechaEmision, fecha, frecuencia);
  const dur = precio ? duration(precio, fecha, flujos) : null;
  return {
    valorResidual: valorResidual(flujos, fecha),
    interesesCorridos: interesesCorridos(flujos, fechaEmision, fecha, frecuencia),
    valorTecnico: vt,
    paridad: precio ? paridad(precio, vt) : null,
    tir: precio ? tir(precio, fecha, flujos) : null,
    durationMacaulay: dur?.macaulay ?? null,
    durationModificada: dur?.modificada ?? null,
    proximoPago: pendientes[0] ?? null,
    vencida: pendientes.length === 0,
  };
}

export interface CobroInversion {
  fecha: Fecha;
  interes: string;
  amortizacion: string;
  total: string;
}

export interface ResultadoInversion {
  /** Lo que se paga: precio × VN / 100 (sin comisiones). */
  costo: string;
  cobros: CobroInversion[];
  totalIntereses: string;
  totalAmortizacion: string;
  totalACobrar: string;
  /** Total a cobrar − costo, si el emisor paga todo y se mantiene hasta el vencimiento. */
  diferencia: string;
  tir: string | null;
}

/**
 * Calculadora: comprar `valorNominal` a `precio` (por cada 100 VN) en `fechaCompra` y
 * mantener hasta el vencimiento. Montos con 2 decimales en la moneda de pago.
 */
export function calcularInversion(params: {
  precio: string;
  fechaCompra: Fecha;
  valorNominal: string;
  flujos: readonly FlujoBono[];
}): ResultadoInversion {
  const { precio, fechaCompra, valorNominal, flujos } = params;
  const factor = new D(valorNominal).dividedBy(100);
  const cobros = flujosPendientes(flujos, fechaCompra).map((f) => {
    const interes = new D(f.interes).times(factor);
    const amortizacion = new D(f.amortizacion).times(factor);
    return {
      fecha: f.fecha,
      interes: interes.toFixed(2),
      amortizacion: amortizacion.toFixed(2),
      total: interes.plus(amortizacion).toFixed(2),
    };
  });
  const sumar = (k: 'interes' | 'amortizacion' | 'total') =>
    cobros.reduce((acc, c) => acc.plus(c[k]), new D(0));
  const costo = new D(precio).times(factor);
  const total = sumar('total');
  return {
    costo: costo.toFixed(2),
    cobros,
    totalIntereses: sumar('interes').toFixed(2),
    totalAmortizacion: sumar('amortizacion').toFixed(2),
    totalACobrar: total.toFixed(2),
    diferencia: total.minus(costo).toFixed(2),
    tir: tir(precio, fechaCompra, flujos),
  };
}

/**
 * Arma un cronograma estándar para cargar más rápido en el admin: tasa fija, pagos cada
 * `frecuencia` contando hacia atrás desde el vencimiento, intereses act/365 sobre el valor
 * residual y amortización en `cuotasAmortizacion` partes iguales en los últimos pagos
 * (1 = todo al vencimiento). El admin puede corregir cada fila después.
 */
export function armarCronograma(params: {
  fechaEmision: Fecha;
  fechaVencimiento: Fecha;
  /** Tasa nominal anual en % ("8.5"). */
  tasaAnual: string;
  frecuencia: FrecuenciaPagoON;
  cuotasAmortizacion: number;
}): FlujoBono[] {
  const { fechaEmision, fechaVencimiento, tasaAnual, frecuencia, cuotasAmortizacion } = params;
  if (compararFechas(fechaEmision, fechaVencimiento) >= 0) {
    throw new RangeError('El vencimiento tiene que ser posterior a la emisión');
  }
  const meses = MESES_POR_FRECUENCIA[frecuencia];
  const fechas: Fecha[] = [];
  if (meses === null) {
    fechas.push(fechaVencimiento);
  } else {
    const dia = Number(fechaVencimiento.slice(8, 10));
    for (let i = 0; ; i++) {
      const f = sumarMeses(fechaVencimiento, -meses * i, dia);
      if (compararFechas(f, fechaEmision) <= 0) break;
      fechas.unshift(f);
      if (i > 1200) break;
    }
  }
  const cuotas = Math.max(1, Math.min(Math.trunc(cuotasAmortizacion), fechas.length));
  const porCuota = new D(100).dividedBy(cuotas);
  const tasa = new D(tasaAnual).dividedBy(100);
  let residual = new D(100);
  let anterior = fechaEmision;
  return fechas.map((fecha, i) => {
    const dias = diasEntre(anterior, fecha);
    const interes = residual.times(tasa).times(dias).dividedBy(365);
    const esCuota = i >= fechas.length - cuotas;
    const amortizacion = esCuota
      ? i === fechas.length - 1
        ? residual
        : porCuota.toDecimalPlaces(4, Decimal.ROUND_DOWN)
      : new D(0);
    residual = residual.minus(amortizacion);
    anterior = fecha;
    return { fecha, interes: interes.toFixed(4), amortizacion: amortizacion.toFixed(4) };
  });
}

/**
 * Número en formato es-AR sin símbolo, determinístico: formatearDecimal('1234.5') → "1.234,50".
 * Para precios, tasas, TIR y duration en pantalla.
 */
export function formatearDecimal(valor: string, decimales = 2): string {
  const redondeado = new Decimal(valor).toDecimalPlaces(decimales, Decimal.ROUND_HALF_UP);
  const [entera = '0', fraccion] = redondeado.abs().toFixed(decimales).split('.');
  const enteraAgrupada = entera.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const signo = redondeado.isNegative() && !redondeado.isZero() ? '-' : '';
  return `${signo}${fraccion ? `${enteraAgrupada},${fraccion}` : enteraAgrupada}`;
}
export * from './cartera';
export * from './pegado';
export * from './mercado';
export * from './niveles';
export * from './curva';
