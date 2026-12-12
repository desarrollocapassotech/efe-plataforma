import { z } from 'zod';
import { FechaSchema, ImporteSchema, MonedaSchema, MontoSchema } from './base';

export const ESTADOS_OBJETIVO = ['ACTIVO', 'CUMPLIDO', 'ARCHIVADO'] as const;
export type EstadoObjetivo = (typeof ESTADOS_OBJETIVO)[number];
export const EstadoObjetivoSchema = z.enum(ESTADOS_OBJETIVO);

const nombre = z.string().trim().min(1, 'Poné un nombre').max(60);
const icono = z.string().trim().min(1).max(16);
/** Dónde se guarda la plata del objetivo: texto libre ("Mercado Pago", "IOL", "Plazo fijo"). */
const ubicacion = z.string().trim().min(1).max(60);

/** Sugerencias para "¿Dónde lo tenés?" (se puede escribir cualquier otra). */
export const UBICACIONES_SUGERIDAS = [
  'Mercado Pago',
  'Cuenta bancaria',
  'Plazo fijo',
  'Efectivo',
  'Bull Market (BMB)',
  'InvertirOnline (IOL)',
  'Balanz',
  'Inviu',
  'Cocos',
  'Naranja X',
  'Ualá',
] as const;
/** Porcentaje de los ingresos del mes que se destina al objetivo: "10" o "2.5" (0 < p ≤ 100). */
export const PorcentajeIngresosSchema = z
  .string()
  .regex(/^\d{1,3}(\.\d{1,2})?$/, { message: 'Porcentaje inválido (ej. 10 o 2.5)' })
  .refine((v) => Number(v) > 0 && Number(v) <= 100, {
    message: 'El porcentaje tiene que ser mayor a 0 y hasta 100',
  });

/** POST /objetivos */
export const CrearObjetivoSchema = z
  .strictObject({
    nombre,
    icono: icono.nullable().optional(),
    /** null u omitido = objetivo sin meta (solo se acumula). */
    montoObjetivo: MontoSchema.nullable().optional(),
    moneda: MonedaSchema.default('ARS'),
    fechaObjetivo: FechaSchema.nullable().optional(),
    aporteMensualPlaneado: MontoSchema.nullable().optional(),
    porcentajeIngresos: PorcentajeIngresosSchema.nullable().optional(),
    ubicacion: ubicacion.nullable().optional(),
    /**
     * Lo que ya tenías ahorrado antes de crear el objetivo. Se guarda como un aporte de hoy
     * marcado como ahorro previo: suma al avance pero no a lo puesto en el mes.
     */
    ahorroInicial: MontoSchema.nullable().optional(),
  })
  .refine((d) => !d.fechaObjetivo || d.montoObjetivo, {
    path: ['fechaObjetivo'],
    message: 'Para poner una fecha, el objetivo necesita un monto a juntar',
  });
export type CrearObjetivo = z.input<typeof CrearObjetivoSchema>;

/**
 * PATCH /objetivos/:id. CUMPLIDO es "terminado": se marca a mano, en cualquier momento
 * (no hace falta llegar al 100 % ni tener meta). La moneda no se cambia si ya tiene aportes.
 */
export const ActualizarObjetivoSchema = z
  .strictObject({
    nombre,
    icono: icono.nullable(),
    montoObjetivo: MontoSchema.nullable(),
    moneda: MonedaSchema,
    fechaObjetivo: FechaSchema.nullable(),
    aporteMensualPlaneado: MontoSchema.nullable(),
    porcentajeIngresos: PorcentajeIngresosSchema.nullable(),
    ubicacion: ubicacion.nullable(),
    estado: EstadoObjetivoSchema,
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'Mandá al menos un campo para actualizar' });
export type ActualizarObjetivo = z.infer<typeof ActualizarObjetivoSchema>;

/** POST /objetivos/:id/aportes. Negativo = retiro. */
export const CrearAporteSchema = z.strictObject({
  monto: ImporteSchema.refine((v) => !/^-?0+(\.0+)?$/.test(v), {
    message: 'El monto no puede ser cero',
  }),
  fecha: FechaSchema,
  nota: z.string().trim().max(200).nullable().optional(),
  /**
   * Plata que ya estaba ahorrada de antes: suma al objetivo, pero no cuenta como puesta en el
   * mes de su fecha (no se resta de "Te queda este mes" ni entra en el ritmo de ahorro).
   */
  ahorroPrevio: z.boolean().optional(),
});
export type CrearAporte = z.infer<typeof CrearAporteSchema>;

/** PATCH /objetivos/:id/aportes/:aporteId: marcar o desmarcar un aporte como ahorro previo. */
export const ActualizarAporteSchema = z.strictObject({ ahorroPrevio: z.boolean() });
export type ActualizarAporte = z.infer<typeof ActualizarAporteSchema>;

export const AporteSchema = z.object({
  id: z.string(),
  monto: z.string(),
  fecha: FechaSchema,
  nota: z.string().nullable(),
  ahorroPrevio: z.boolean(),
  creadoEn: z.iso.datetime(),
});
export type Aporte = z.infer<typeof AporteSchema>;

export const AvanceSchema = z.object({
  acumulado: z.string(),
  porcentaje: z.string().nullable(),
  faltante: z.string().nullable(),
  mesesRestantes: z.number().int().nullable(),
  aporteMensualSugerido: z.string().nullable(),
  ritmoMensual: z.string(),
  fechaEstimada: FechaSchema.nullable(),
  sinEmpezar: z.boolean(),
  enCamino: z.boolean(),
});

export const ObjetivoSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  icono: z.string().nullable(),
  /** null = sin meta. */
  montoObjetivo: z.string().nullable(),
  moneda: MonedaSchema,
  fechaObjetivo: FechaSchema.nullable(),
  aporteMensualPlaneado: z.string().nullable(),
  /** Porcentaje de los ingresos del mes asignado al objetivo ("10.00"); null si no tiene. */
  porcentajeIngresos: z.string().nullable(),
  /** Dónde se guarda la plata; null si no se indicó. */
  ubicacion: z.string().nullable(),
  estado: EstadoObjetivoSchema,
  creadoEn: z.iso.datetime(),
  avance: AvanceSchema,
  /** Aportes con fecha en el mes actual, sin el ahorro previo (los retiros restan). */
  aportadoEsteMes: z.string(),
});
export type Objetivo = z.infer<typeof ObjetivoSchema>;

/** GET /objetivos/:id: el objetivo con su historial de aportes (más nuevo primero). */
export const ObjetivoDetalleSchema = ObjetivoSchema.extend({ aportes: z.array(AporteSchema) });
export type ObjetivoDetalle = z.infer<typeof ObjetivoDetalleSchema>;
