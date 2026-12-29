import Decimal from 'decimal.js';
import { compararFechas, type Fecha, sumarDias } from '../fechas';

/**
 * Lo que Flor hacía a mano en su Excel de ONs y ahora calcula la plataforma: mínima inversión,
 * grupos de calificación y en qué meses paga cada ON (calendario de cobros).
 */

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

interface Pago {
  fecha: Fecha;
  interes: string;
  amortizacion: string;
}

/**
 * Plata necesaria para comprar la lámina mínima al precio dado (por cada 100 VN):
 * lámina × precio / 100, con 2 decimales. null si falta alguno de los dos.
 */
export function minimaInversion(laminaMinima: string | null, precio: string | null): string | null {
  if (!laminaMinima || !precio) return null;
  const l = new D(laminaMinima);
  const p = new D(precio);
  if (!l.isFinite() || !p.isFinite() || l.lte(0) || p.lte(0)) return null;
  return l.times(p).dividedBy(100).toFixed(2);
}

/** Grupos del filtro por calificación. Sin corto plazo: Elías pidió sacarlo (29/12/2026). */
export const GRUPOS_CALIFICACION = ['AAA', 'AA', 'A', 'BBB', 'BB_O_MENOS'] as const;
export type GrupoCalificacion = (typeof GRUPOS_CALIFICACION)[number];

export const ETIQUETAS_GRUPO_CALIFICACION: Readonly<Record<GrupoCalificacion, string>> =
  Object.freeze({
    AAA: 'AAA',
    AA: 'AA',
    A: 'A',
    BBB: 'BBB',
    BB_O_MENOS: 'BB o menos',
  });

/**
 * Agrupa la calificación de una agencia por su escalón, sin los + y −: "AA-(arg)", "AA.ar*" y
 * "AA+ (arg)" van a AA. Las de corto plazo ("A1+(arg)") no entran en ningún grupo, así que no
 * aparecen al filtrar por calificación. null si no hay o no se reconoce.
 */
export function grupoCalificacion(calificacion: string | null): GrupoCalificacion | null {
  if (!calificacion) return null;
  const limpia = calificacion.trim().toUpperCase();
  if (/^A-?[1-3]\+?/.test(limpia)) return null;
  const m = /^(AAA|AA|A|BBB|BB|B|CCC|CC|C|D)(?![A-Z])/.exec(limpia);
  if (!m) return null;
  const escalon = m[1]!;
  if (escalon === 'AAA' || escalon === 'AA' || escalon === 'A' || escalon === 'BBB') return escalon;
  return 'BB_O_MENOS';
}

/** Láminas mínimas del filtro (pedido de Elías, 29/12/2026): 1, 100, 1.000 y 10.000. */
export const GRUPOS_LAMINA_MINIMA = ['1', '100', '1000', '10000'] as const;
export type GrupoLaminaMinima = (typeof GRUPOS_LAMINA_MINIMA)[number];

export const ETIQUETAS_GRUPO_LAMINA_MINIMA: Readonly<Record<GrupoLaminaMinima, string>> =
  Object.freeze({ '1': '1', '100': '100', '1000': '1.000', '10000': '10.000' });

/**
 * Cuál de las láminas del filtro es la de la ON, si es exactamente una de ellas. Otras láminas
 * (ej. 50 o 1.100) dan null y no aparecen al filtrar por lámina.
 */
export function grupoLaminaMinima(laminaMinima: string | null): GrupoLaminaMinima | null {
  if (!laminaMinima) return null;
  let l: Decimal;
  try {
    l = new D(laminaMinima);
  } catch {
    return null;
  }
  if (!l.isFinite()) return null;
  return GRUPOS_LAMINA_MINIMA.find((g) => l.equals(g)) ?? null;
}

/** Mes de una fecha como "2027-01". */
export const mesDe = (fecha: Fecha): string => fecha.slice(0, 7);

/**
 * Meses del año (1 a 12) en los que la ON paga algo en los próximos 12 meses desde la fecha,
 * ordenados. Sirve para mostrar "paga en enero y julio".
 */
export function mesesDePago(flujos: readonly Pago[], fecha: Fecha): number[] {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const limite = `${String(a + 1).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const meses = new Set<number>();
  for (const f of flujos) {
    if (compararFechas(f.fecha, fecha) > 0 && compararFechas(f.fecha, limite) <= 0) {
      if (!new D(f.interes).plus(f.amortizacion).isZero()) meses.add(Number(f.fecha.slice(5, 7)));
    }
  }
  return [...meses].sort((x, y) => x - y);
}

export interface PagoCalendario {
  ticker: string;
  fecha: Fecha;
  interes: string;
  amortizacion: string;
  total: string;
}

export interface MesCalendario {
  /** "2027-01" */
  mes: string;
  pagos: PagoCalendario[];
}

/**
 * Calendario de cobros: para cada mes desde el de `desde` y durante `meses` meses, qué ON pagan
 * y cuánto, por cada 100 VN original. Solo cuenta pagos posteriores a `desde` (los que cobra
 * quien compra ese día). Los meses sin pagos también aparecen, vacíos.
 */
export function calendarioCobros(
  ons: readonly { ticker: string; flujos: readonly Pago[] }[],
  desde: Fecha,
  meses = 12,
): MesCalendario[] {
  if (!Number.isInteger(meses) || meses < 1 || meses > 120) {
    throw new RangeError(`Cantidad de meses inválida: ${meses}`);
  }
  const [a, m] = desde.split('-').map(Number) as [number, number];
  const lista: MesCalendario[] = [];
  const porMes = new Map<string, PagoCalendario[]>();
  for (let i = 0; i < meses; i++) {
    const total = a * 12 + (m - 1) + i;
    const mes = `${String(Math.floor(total / 12)).padStart(4, '0')}-${String((total % 12) + 1).padStart(2, '0')}`;
    const pagos: PagoCalendario[] = [];
    porMes.set(mes, pagos);
    lista.push({ mes, pagos });
  }
  for (const on of ons) {
    for (const f of on.flujos) {
      if (compararFechas(f.fecha, desde) <= 0) continue;
      const pagos = porMes.get(mesDe(f.fecha));
      if (!pagos) continue;
      const total = new D(f.interes).plus(f.amortizacion);
      if (total.isZero()) continue;
      pagos.push({
        ticker: on.ticker,
        fecha: f.fecha,
        interes: new D(f.interes).toFixed(4),
        amortizacion: new D(f.amortizacion).toFixed(4),
        total: total.toFixed(4),
      });
    }
  }
  for (const { pagos } of lista) {
    pagos.sort((x, y) => compararFechas(x.fecha, y.fecha) || x.ticker.localeCompare(y.ticker));
  }
  return lista;
}

export interface PagoProximo extends PagoCalendario {
  emisor: string;
}

/**
 * Pagos de renta o amortización entre `desde` y `desde + dias` (los dos días incluidos), por
 * cada 100 VN original, ordenados por fecha. Es lo que se avisa por mail a los admins.
 */
export function pagosProximos(
  ons: readonly { ticker: string; emisor: string; flujos: readonly Pago[] }[],
  desde: Fecha,
  dias = 7,
): PagoProximo[] {
  if (!Number.isInteger(dias) || dias < 0 || dias > 366) {
    throw new RangeError(`Cantidad de días inválida: ${dias}`);
  }
  const hasta = sumarDias(desde, dias);
  const pagos: PagoProximo[] = [];
  for (const on of ons) {
    for (const f of on.flujos) {
      if (compararFechas(f.fecha, desde) < 0 || compararFechas(f.fecha, hasta) > 0) continue;
      const total = new D(f.interes).plus(f.amortizacion);
      if (total.isZero()) continue;
      pagos.push({
        ticker: on.ticker,
        emisor: on.emisor,
        fecha: f.fecha,
        interes: new D(f.interes).toFixed(4),
        amortizacion: new D(f.amortizacion).toFixed(4),
        total: total.toFixed(4),
      });
    }
  }
  return pagos.sort((x, y) => compararFechas(x.fecha, y.fecha) || x.ticker.localeCompare(y.ticker));
}
