import { comparar, dinero, formatearMoneda, type Moneda } from '@efe/shared/dinero';

const SIMBOLO: Record<Moneda, string> = { ARS: '$', USD: 'US$' };
const NBSP = '\u00a0';

/**
 * Monto abreviado para ejes y lugares chicos: "$ 1,2 M", "$ 850 mil", "$ 950".
 * Solo para mostrar (redondea): los montos exactos se ven en la lista o la tabla.
 */
export function montoCompacto(valor: string | number, moneda: Moneda): string {
  const v = dinero(valor);
  const abs = v.abs();
  const signo = v.isNegative() && !v.isZero() ? '-' : '';
  let numero: string;
  if (comparar(abs, 1_000_000) >= 0) {
    numero = `${abs.div(1_000_000).toDecimalPlaces(1).toString().replace('.', ',')}${NBSP}M`;
  } else if (comparar(abs, 1_000) >= 0) {
    numero = `${abs.div(1_000).toDecimalPlaces(0).toString()}${NBSP}mil`;
  } else {
    return formatearMoneda(valor, moneda, { decimales: 0 });
  }
  return `${signo}${SIMBOLO[moneda]}${NBSP}${numero}`;
}

/**
 * Monto para leer: "$ 15.000" si es redondo y "$ 15.000,50" solo si tiene centavos. Los ",00"
 * ocupan lugar en el celular y no dicen nada.
 */
export function montoLegible(
  valor: string,
  moneda: Moneda,
  opciones: { signo?: boolean } = {},
): string {
  const redondo = dinero(valor).toDecimalPlaces(2).isInteger();
  return formatearMoneda(valor, moneda, { ...opciones, decimales: redondo ? 0 : 2 });
}

/** "46 %" a partir de "46.15" (sin decimales: es para leer de un vistazo). */
export function porcentajeRedondo(valor: string): string {
  return `${dinero(valor).toDecimalPlaces(0).toString()}${NBSP}%`;
}
