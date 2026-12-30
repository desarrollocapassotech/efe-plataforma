import type { ONAdmin } from '@efe/shared/schemas';
import { compararFechas } from '@efe/shared/fechas';
import { analizarON, fechaLiquidacion } from '@efe/shared/renta-fija';

/** Si la ON ya venció a la fecha dada. */
export const vencida = (on: ONAdmin, fecha: string) =>
  compararFechas(on.fechaVencimiento, fecha) <= 0;

export type AnalisisFila = ReturnType<typeof analizarON> | null;

/** TIR, paridad y duration de una ON con su último precio (null si no hay precio o venció). */
export const analisisDe = (on: ONAdmin, fecha: string): AnalisisFila => {
  if (!on.precio || vencida(on, fecha)) return null;
  try {
    return analizarON({
      flujos: on.flujos,
      fechaEmision: on.fechaEmision,
      frecuencia: on.frecuencia,
      fecha: fechaLiquidacion(fecha),
      precio: on.precio.precio,
    });
  } catch {
    return null;
  }
};
