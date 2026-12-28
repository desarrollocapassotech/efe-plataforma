import { describe, expect, it } from 'vitest';
import { lineaTendencia, regresionLogaritmica, valorTendencia } from './curva';

describe('regresionLogaritmica', () => {
  it('recupera a y b de puntos exactos de y = a + b·ln(x)', () => {
    const puntos = [0.5, 1, 2, 4, 6].map((x) => ({ x, y: 4 + 1.5 * Math.log(x) }));
    const t = regresionLogaritmica(puntos)!;
    expect(t.a).toBeCloseTo(4, 10);
    expect(t.b).toBeCloseTo(1.5, 10);
  });

  it('minimiza la distancia vertical con puntos que no caen justo en la curva', () => {
    // Con x = 1 y x = e la regresión pasa por el promedio de cada par.
    const t = regresionLogaritmica([
      { x: 1, y: 2 },
      { x: 1, y: 4 },
      { x: Math.E, y: 6 },
      { x: Math.E, y: 8 },
    ])!;
    expect(t.a).toBeCloseTo(3, 10);
    expect(t.b).toBeCloseTo(4, 10);
  });

  it('ignora x ≤ 0 y valores que no son números', () => {
    const t = regresionLogaritmica([
      { x: 0, y: 50 },
      { x: -1, y: 50 },
      { x: Number.NaN, y: 1 },
      { x: 1, y: 5 },
      { x: Math.E, y: 7 },
    ])!;
    expect(t.a).toBeCloseTo(5, 10);
    expect(t.b).toBeCloseTo(2, 10);
  });

  it('null con menos de 2 puntos o todos en la misma x', () => {
    expect(regresionLogaritmica([])).toBeNull();
    expect(regresionLogaritmica([{ x: 2, y: 3 }])).toBeNull();
    expect(
      regresionLogaritmica([
        { x: 2, y: 3 },
        { x: 2, y: 5 },
      ]),
    ).toBeNull();
  });
});

describe('valorTendencia y lineaTendencia', () => {
  const t = { a: 4, b: 1.5 };
  it('evalúa la curva y no existe en x ≤ 0', () => {
    expect(valorTendencia(t, 1)).toBe(4);
    expect(valorTendencia(t, 0)).toBeNull();
  });
  it('dibuja de desde a hasta, sin arrancar en 0', () => {
    const l = lineaTendencia(t, 0, 6, 3);
    expect(l).toHaveLength(4);
    expect(l[0]!.x).toBeCloseTo(0.05);
    expect(l[3]!.x).toBeCloseTo(6);
    expect(l[3]!.y).toBeCloseTo(4 + 1.5 * Math.log(6));
    expect(lineaTendencia(t, 3, 2)).toEqual([]);
  });
});
