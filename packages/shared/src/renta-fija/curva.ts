/**
 * Curva de rendimientos (yield curve) de ONs, como la usa Flor: eje X la duration modificada
 * (años), eje Y la TIR anual, y una línea de tendencia logarítmica y = a + b·ln(x).
 * Son cuentas para dibujar: trabajan con number, nunca con montos de dinero.
 */

export interface PuntoXY {
  x: number;
  y: number;
}

export interface TendenciaLog {
  a: number;
  b: number;
}

/**
 * Regresión por mínimos cuadrados de y = a + b·ln(x). Ignora los puntos con x ≤ 0 (el
 * logaritmo no existe) o que no son números. null si quedan menos de 2 puntos o todos tienen
 * la misma x (no hay pendiente que estimar).
 */
export function regresionLogaritmica(puntos: readonly PuntoXY[]): TendenciaLog | null {
  const validos = puntos.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.x > 0);
  const n = validos.length;
  if (n < 2) return null;
  const ls = validos.map((p) => Math.log(p.x));
  const mediaL = ls.reduce((s, l) => s + l, 0) / n;
  const mediaY = validos.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  validos.forEach((p, i) => {
    const d = ls[i]! - mediaL;
    sxx += d * d;
    sxy += d * (p.y - mediaY);
  });
  if (sxx === 0) return null;
  const b = sxy / sxx;
  return { a: mediaY - b * mediaL, b };
}

/** Valor de la tendencia en x (null si x ≤ 0). */
export function valorTendencia(t: TendenciaLog, x: number): number | null {
  return x > 0 ? t.a + t.b * Math.log(x) : null;
}

/** Puntos para dibujar la tendencia entre desde y hasta (x > 0), espaciados parejo. */
export function lineaTendencia(
  t: TendenciaLog,
  desde: number,
  hasta: number,
  pasos = 60,
): PuntoXY[] {
  const inicio = Math.max(desde, 0.05);
  if (!(hasta > inicio)) return [];
  const paso = (hasta - inicio) / pasos;
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const x = inicio + paso * i;
    return { x, y: t.a + t.b * Math.log(x) };
  });
}
