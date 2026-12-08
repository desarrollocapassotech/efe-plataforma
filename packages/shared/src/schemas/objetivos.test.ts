import { describe, expect, it } from 'vitest';
import { CrearObjetivoSchema, PorcentajeIngresosSchema } from './objetivos';

describe('CrearObjetivoSchema', () => {
  it('acepta un objetivo sin meta con porcentaje de ingresos', () => {
    const r = CrearObjetivoSchema.safeParse({ nombre: 'Jubilación', porcentajeIngresos: '10' });
    expect(r.success).toBe(true);
  });

  it('una fecha sin monto a juntar no tiene sentido', () => {
    const r = CrearObjetivoSchema.safeParse({ nombre: 'Viaje', fechaObjetivo: '2027-06-01' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['fechaObjetivo']);
  });
});

describe('PorcentajeIngresosSchema', () => {
  it('entre 0 (exclusivo) y 100, hasta 2 decimales', () => {
    for (const ok of ['10', '2.5', '100', '0.5'])
      expect(PorcentajeIngresosSchema.safeParse(ok).success).toBe(true);
    for (const mal of ['0', '101', '-5', '10.555', 'diez'])
      expect(PorcentajeIngresosSchema.safeParse(mal).success).toBe(false);
  });
});
