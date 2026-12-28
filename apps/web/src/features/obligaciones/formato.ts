import { compararFechas, type Fecha } from '@efe/shared/fechas';
import { formatearDecimal, minimaInversion } from '@efe/shared/renta-fija';
import {
  monedaDeCalculo,
  type ClasificacionEmisor,
  type MonedaEmisionON,
  type ONDetalle,
  type ONResumida,
} from '@efe/shared/schemas';

/** Las ONs en dólares y las dólar linked se analizan en dólares; las de pesos, en pesos. */
export const simbolo = (moneda: MonedaEmisionON) =>
  monedaDeCalculo(moneda) === 'USD' ? 'US$' : '$';

/** "US$ 98,50". */
export const conSimbolo = (valor: string, moneda: MonedaEmisionON, decimales = 2) =>
  `${simbolo(moneda)} ${formatearDecimal(valor, decimales)}`;

/** "8,25%" o "—" si no se pudo calcular. */
export const porcentaje = (valor: string | null) =>
  valor === null ? '—' : `${formatearDecimal(valor)}%`;

/** "2,31 años" o "—". */
export const enAnios = (valor: string | null) => {
  if (valor === null) return '—';
  return `${formatearDecimal(valor)} ${valor === '1.00' ? 'año' : 'años'}`;
};

/** Número es-AR sin símbolo: "1.234,56". */
export const numero = (valor: string, decimales = 2) => formatearDecimal(valor, decimales);

export const COLOR_SEMAFORO: Readonly<Record<ClasificacionEmisor, string>> = Object.freeze({
  VERDE: 'bg-success',
  AMARILLO: 'bg-warning',
  ROJO: 'bg-destructive',
});

export const NOMBRE_SEMAFORO: Readonly<Record<ClasificacionEmisor, string>> = Object.freeze({
  VERDE: 'Verde',
  AMARILLO: 'Amarillo',
  ROJO: 'Rojo',
});

/** Años (con decimales) que faltan para el vencimiento, contados en días/365. */
export function aniosHasta(desde: Fecha, hasta: Fecha): number {
  const ms = Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`);
  return ms / (365 * 86_400_000);
}

/** "Vence en 3 años" / "Vence en 8 meses" / "Vence en 12 días". */
export function plazoTexto(hoy: Fecha, vencimiento: Fecha): string {
  if (compararFechas(vencimiento, hoy) <= 0) return 'Vencida';
  const dias = Math.round(aniosHasta(hoy, vencimiento) * 365);
  if (dias < 60) return `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`;
  const meses = Math.round(dias / 30.4);
  if (meses < 24) return `Vence en ${meses} meses`;
  const anios = Math.round((dias / 365) * 10) / 10;
  return `Vence en ${String(anios).replace('.', ',')} años`;
}

/** "9,5 años" / "8 meses" / "Vencida": el plazo sin el "Vence en" (para chips). */
export function plazoCorto(hoy: Fecha, vencimiento: Fecha): string {
  return plazoTexto(hoy, vencimiento).replace(/^Vence en /, '');
}

/** "hoy 10:55" / "ayer 10:55" / "21/12 10:55": cuándo, en lo mínimo para un chip. */
export function cuandoCorto(descripcion: string): string {
  return descripcion.replace(/^el /, '').replace(' a las ', ' ');
}

/** "21/12" de una fecha YYYY-MM-DD. */
export const diaMes = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

/** Cuántas ONs se pueden comparar a la vez. */
export const MAX_COMPARAR = 3;
/** TIR en dólares (%) a partir de la cual se muestra el consejo de "mucho rendimiento". */
export const TIR_ALTA_USD = 10;
/** Plazo (años) a partir del cual se recuerda pensar en cuándo se necesita la plata. */
export const PLAZO_LARGO_ANIOS = 3;

export type OrdenONs = 'TIR' | 'VENCIMIENTO' | 'PARIDAD' | 'VOLUMEN' | 'DURATION';

/** Solo para ordenar (no es un cálculo de dinero). null va al final, en cualquier orden. */
function compararDecimal(a: string | null, b: string | null, desc: boolean): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const c = Number(a) - Number(b);
  return desc ? -c : c;
}

export function ordenarONs(ons: readonly ONResumida[], orden: OrdenONs): ONResumida[] {
  return [...ons].sort((a, b) => {
    if (orden === 'TIR') return compararDecimal(a.analisis.tir, b.analisis.tir, true);
    if (orden === 'PARIDAD') return compararDecimal(a.analisis.paridad, b.analisis.paridad, false);
    if (orden === 'VOLUMEN') {
      return compararDecimal(a.precio?.montoOperado ?? null, b.precio?.montoOperado ?? null, true);
    }
    if (orden === 'DURATION') {
      return compararDecimal(a.analisis.durationModificada, b.analisis.durationModificada, false);
    }
    return a.fechaVencimiento.localeCompare(b.fechaVencimiento);
  });
}

/** Tickers de la URL de comparación (?t=A,B,C), sin repetir y hasta MAX_COMPARAR. */
export function tickersDe(valor: string | null): string[] {
  const lista = (valor ?? '')
    .split(',')
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  return [...new Set(lista)].slice(0, MAX_COMPARAR);
}

/** Supuestos de la calculadora, a la vista (el doc pide que sean explícitos). */
export function supuestosDe(on: Pick<ONDetalle, 'monedaEmision' | 'tipoTasa'>): string[] {
  const lista = [
    'La empresa paga todos los intereses y el capital en fecha.',
    'Mantenés la ON hasta el vencimiento.',
    'Los intereses que cobrás se reinvierten al mismo rendimiento.',
    'No incluye comisiones ni impuestos.',
    'Una compra de hoy se liquida mañana (plazo 24 h): el rendimiento se calcula a esa fecha.',
    'Si comprás el mismo día de un pago, ese pago lo cobra quien te vende.',
  ];
  if (on.tipoTasa === 'VARIABLE') {
    lista.push(
      'La tasa es variable: los intereses futuros se calcularon con la tasa de hoy y pueden cambiar.',
    );
  }
  if (on.monedaEmision === 'DOLAR_LINKED') {
    lista.push(
      'Es dólar linked: se paga en pesos al dólar oficial. Acá todo se calcula en dólares.',
    );
  }
  return lista;
}

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** "ene, abr, jul y oct" (meses 1..12), o "" si no hay. */
export function mesesTexto(meses: readonly number[]): string {
  const nombres = [...new Set(meses)].sort((a, b) => a - b).map((m) => MESES_CORTOS[m - 1]!);
  if (nombres.length <= 1) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

/** "US$ 98,50" para comprar la lámina mínima al precio dado, o null si falta un dato. */
export function minimaTexto(
  on: Pick<ONResumida, 'laminaMinima' | 'monedaEmision'>,
  precio: string | null | undefined,
): string | null {
  if (!on.laminaMinima || !precio) return null;
  const monto = minimaInversion(on.laminaMinima, precio);
  return monto === null ? null : conSimbolo(monto, on.monedaEmision);
}
