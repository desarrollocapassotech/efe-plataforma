import Decimal from 'decimal.js';
import { z } from 'zod';
import { compararFechas } from '../fechas';
import { FRECUENCIAS_PAGO_ON } from '../renta-fija';
import { FechaSchema, MonedaSchema } from './base';

/**
 * Analizador de obligaciones negociables (Etapa 3, módulo 2). Los datos de cada ON los carga
 * Flor en el admin (ficha, cronograma de pagos y precio). La web muestra la ficha, la TIR al
 * último precio cargado, la calculadora, la comparación y la curva.
 *
 * Flujos y precios van por cada 100 de valor nominal original, como cotizan en BYMA.
 */

export const MONEDAS_EMISION_ON = ['USD', 'DOLAR_LINKED', 'ARS'] as const;
export type MonedaEmisionON = (typeof MONEDAS_EMISION_ON)[number];
export const MonedaEmisionONSchema = z.enum(MONEDAS_EMISION_ON);
export const ETIQUETAS_MONEDA_EMISION_ON: Readonly<Record<MonedaEmisionON, string>> = Object.freeze(
  {
    USD: 'Dólares',
    DOLAR_LINKED: 'Dólar linked (paga en pesos al dólar oficial)',
    ARS: 'Pesos',
  },
);

/** Datos de una ON que pueden quedar "para revisar" contra el prospecto, cada uno con su ok. */
export const CAMPOS_REVISAR_ON = [
  'FRECUENCIA',
  'AMORTIZACION',
  'CRONOGRAMA',
  'VENCIMIENTO',
] as const;
export const CampoRevisarONSchema = z.enum(CAMPOS_REVISAR_ON);
export type CampoRevisarON = z.infer<typeof CampoRevisarONSchema>;
export const ETIQUETAS_CAMPO_REVISAR_ON: Readonly<Record<CampoRevisarON, string>> = Object.freeze({
  FRECUENCIA: 'Frecuencia de pago',
  AMORTIZACION: 'Amortización',
  CRONOGRAMA: 'Cronograma de pagos',
  VENCIMIENTO: 'Vencimiento',
});

/** Moneda en que se calculan flujos y precio: las dólar linked se analizan en dólares. */
export function monedaDeCalculo(moneda: MonedaEmisionON): 'ARS' | 'USD' {
  return moneda === 'ARS' ? 'ARS' : 'USD';
}

export const LEYES_ON = ['ARGENTINA', 'NUEVA_YORK', 'OTRA'] as const;
export type LeyON = (typeof LEYES_ON)[number];
export const LeyONSchema = z.enum(LEYES_ON);
export const ETIQUETAS_LEY_ON: Readonly<Record<LeyON, string>> = Object.freeze({
  ARGENTINA: 'Argentina',
  NUEVA_YORK: 'Nueva York',
  OTRA: 'Otra',
});

/**
 * Cómo paga en la práctica una ON en dólares: dólar MEP (cuenta local) o cable (CCL, cuenta
 * en el exterior). En general las de ley Nueva York pagan en cable.
 */
export const MONEDAS_PAGO_ON = ['MEP', 'CCL'] as const;
export type MonedaPagoON = (typeof MONEDAS_PAGO_ON)[number];
export const MonedaPagoONSchema = z.enum(MONEDAS_PAGO_ON);
export const ETIQUETAS_MONEDA_PAGO_ON: Readonly<Record<MonedaPagoON, string>> = Object.freeze({
  MEP: 'Dólar MEP',
  CCL: 'Dólar cable (CCL)',
});

export const TIPOS_TASA_ON = ['FIJA', 'VARIABLE', 'CERO_CUPON'] as const;
export type TipoTasaON = (typeof TIPOS_TASA_ON)[number];
export const TipoTasaONSchema = z.enum(TIPOS_TASA_ON);
export const ETIQUETAS_TIPO_TASA_ON: Readonly<Record<TipoTasaON, string>> = Object.freeze({
  FIJA: 'Fija',
  VARIABLE: 'Variable',
  CERO_CUPON: 'Cero cupón',
});

export const FrecuenciaPagoONSchema = z.enum(FRECUENCIAS_PAGO_ON);
export const ETIQUETAS_FRECUENCIA_ON: Readonly<
  Record<(typeof FRECUENCIAS_PAGO_ON)[number], string>
> = Object.freeze({
  MENSUAL: 'Mensual',
  TRIMESTRAL: 'Trimestral',
  SEMESTRAL: 'Semestral',
  ANUAL: 'Anual',
  AL_VENCIMIENTO: 'Al vencimiento',
});

export const CLASIFICACIONES_EMISOR = ['VERDE', 'AMARILLO', 'ROJO'] as const;
export type ClasificacionEmisor = (typeof CLASIFICACIONES_EMISOR)[number];
export const ClasificacionEmisorSchema = z.enum(CLASIFICACIONES_EMISOR);
export const ETIQUETAS_CLASIFICACION_EMISOR: Readonly<Record<ClasificacionEmisor, string>> =
  Object.freeze({
    VERDE: 'Calidad crediticia relativamente alta',
    AMARILLO: 'Calidad intermedia o mayor incertidumbre',
    ROJO: 'Riesgo crediticio elevado',
  });

export const LIMITES_ON = Object.freeze({
  nombre: 120,
  texto: 300,
  criterio: 2000,
  notas: 2000,
  flujos: 400,
});

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Hasta ${max} caracteres` })
    .nullish()
    .transform((v) => (v ? v : null));

/** Número decimal no negativo como string, hasta 6 decimales: "4.25". */
export const DecimalONSchema = z
  .string()
  .trim()
  .regex(/^\d{1,12}(\.\d{1,6})?$/, { message: 'Número inválido (ej. 4.25)' });

const PositivoONSchema = DecimalONSchema.refine((v) => new Decimal(v).gt(0), {
  message: 'Tiene que ser mayor a cero',
});

// --- Emisores ----------------------------------------------------------------------------

/** POST /admin/emisores y PUT /admin/emisores/:id. La clasificación pide criterio y fecha. */
export const GuardarEmisorSchema = z
  .strictObject({
    nombre: z
      .string()
      .trim()
      .min(1, { message: 'Falta el nombre' })
      .max(LIMITES_ON.nombre, { message: `Hasta ${LIMITES_ON.nombre} caracteres` }),
    sector: textoOpcional(LIMITES_ON.texto),
    clasificacion: ClasificacionEmisorSchema.nullish().transform((v) => v ?? null),
    criterio: textoOpcional(LIMITES_ON.criterio),
    clasificadoEn: FechaSchema.nullish().transform((v) => v ?? null),
  })
  .superRefine((e, ctx) => {
    if (!e.clasificacion) return;
    if (!e.criterio) {
      ctx.addIssue({
        code: 'custom',
        path: ['criterio'],
        message: 'Contá en qué te basaste para la clasificación',
      });
    }
    if (!e.clasificadoEn) {
      ctx.addIssue({
        code: 'custom',
        path: ['clasificadoEn'],
        message: 'Falta la fecha del análisis',
      });
    }
  });
export type GuardarEmisor = z.input<typeof GuardarEmisorSchema>;

export const EmisorSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  sector: z.string().nullable(),
  clasificacion: ClasificacionEmisorSchema.nullable(),
  criterio: z.string().nullable(),
  clasificadoEn: FechaSchema.nullable(),
});
export type Emisor = z.infer<typeof EmisorSchema>;

export const EmisorAdminSchema = EmisorSchema.extend({ cantidadOns: z.number().int() });
export type EmisorAdmin = z.infer<typeof EmisorAdminSchema>;

// --- Obligaciones negociables ------------------------------------------------------------

export const FlujoONSchema = z.object({
  fecha: FechaSchema,
  interes: DecimalONSchema,
  amortizacion: DecimalONSchema,
});
export type FlujoON = z.infer<typeof FlujoONSchema>;

/** POST /admin/ons y PUT /admin/ons/:id. */
export const GuardarONSchema = z
  .strictObject({
    ticker: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,12}$/, { message: 'Ticker inválido (letras y números, ej. YMCXO)' }),
    nombre: z
      .string()
      .trim()
      .min(1, { message: 'Falta el nombre' })
      .max(LIMITES_ON.nombre, { message: `Hasta ${LIMITES_ON.nombre} caracteres` }),
    emisorId: z.string().min(1, { message: 'Elegí el emisor' }),
    monedaEmision: MonedaEmisionONSchema,
    ley: LeyONSchema,
    monedaPago: MonedaPagoONSchema.nullish().transform((v) => v ?? null),
    /** Puede faltar en las ON precargadas: los intereses corridos salen del pago anterior. */
    fechaEmision: FechaSchema.nullish().transform((v) => v ?? null),
    fechaVencimiento: FechaSchema,
    /** Tasa nominal anual en % ("8.5"). En las variables, la vigente o la supuesta. */
    tasaAnual: DecimalONSchema,
    tipoTasa: TipoTasaONSchema,
    descripcionTasa: textoOpcional(LIMITES_ON.texto),
    frecuencia: FrecuenciaPagoONSchema,
    amortizacion: z
      .string()
      .trim()
      .min(1, { message: 'Describí cómo amortiza (ej. 100 % al vencimiento)' })
      .max(LIMITES_ON.texto),
    calificacion: textoOpcional(LIMITES_ON.texto),
    calificadora: textoOpcional(LIMITES_ON.texto),
    laminaMinima: PositivoONSchema.nullish().transform((v) => v ?? null),
    notas: textoOpcional(LIMITES_ON.notas),
    publicada: z.boolean().default(false),
    /** Está en el monitor de EFE (la selección que Flor sigue y comparte). */
    enMonitor: z.boolean().default(false),
    /** Se ve por defecto en la curva de rendimientos de la web (ONs de los principales emisores). */
    enCurvaPrincipal: z.boolean().default(false),
    /** Solo admin: datos que faltan confirmar contra el prospecto. */
    revisar: z.boolean().default(false),
    /** Solo admin: qué datos falta confirmar (cada uno se tilda "ok" al editar). */
    camposRevisar: z
      .array(CampoRevisarONSchema)
      .default([])
      .transform((v) => [...new Set(v)]),
    /** Solo admin: de dónde salieron la ficha y el cronograma. */
    origenDatos: textoOpcional(LIMITES_ON.notas),
    /** Solo admin: qué hay que chequear contra el prospecto. */
    motivoRevision: textoOpcional(LIMITES_ON.notas),
    flujos: z
      .array(FlujoONSchema)
      .min(1, { message: 'Cargá al menos un pago' })
      .max(LIMITES_ON.flujos),
  })
  .superRefine((on, ctx) => {
    if (on.fechaEmision && compararFechas(on.fechaEmision, on.fechaVencimiento) >= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['fechaVencimiento'],
        message: 'El vencimiento tiene que ser posterior a la emisión',
      });
      return;
    }
    const vistas = new Set<string>();
    let amortizado = new Decimal(0);
    on.flujos.forEach((f, i) => {
      if (vistas.has(f.fecha)) {
        ctx.addIssue({ code: 'custom', path: ['flujos', i, 'fecha'], message: 'Fecha repetida' });
      }
      vistas.add(f.fecha);
      if (
        (on.fechaEmision && compararFechas(f.fecha, on.fechaEmision) <= 0) ||
        compararFechas(f.fecha, on.fechaVencimiento) > 0
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['flujos', i, 'fecha'],
          message: 'El pago tiene que estar entre la emisión y el vencimiento',
        });
      }
      amortizado = amortizado.plus(f.amortizacion);
    });
    // Se pueden cargar solo los pagos que faltan (como el Excel de Flor): las amortizaciones
    // suman lo que queda por devolver, que es 100 si todavía no devolvió nada.
    if (amortizado.lte(0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['flujos'],
        message: 'Falta la devolución del capital: cargá al menos una amortización',
      });
    } else if (amortizado.minus(100).gt('0.01')) {
      ctx.addIssue({
        code: 'custom',
        path: ['flujos'],
        message: `Las amortizaciones no pueden sumar más de 100 (suman ${amortizado.toFixed(2)})`,
      });
    }
  });
export type GuardarON = z.input<typeof GuardarONSchema>;

/** POST /admin/ons/:id/precios: precio por cada 100 VN en la moneda de cálculo de la ON. */
/** Monto operado: un número con punto decimal, cero o más (string, como todo monto). */
export const MontoOperadoONSchema = z
  .string()
  .regex(/^\d{1,18}(\.\d{1,2})?$/, { message: 'Monto operado inválido (ej. 39430.52)' });

export const CargarPrecioONSchema = z.strictObject({
  precio: PositivoONSchema,
  fecha: FechaSchema,
});
export type CargarPrecioON = z.infer<typeof CargarPrecioONSchema>;

/**
 * POST /admin/ons/precios: varios precios del mismo día de una vez (los que se leyeron de la
 * tabla pegada en el admin). Se guardan todos o ninguno.
 */
export const CargarPreciosONSchema = z
  .strictObject({
    fecha: FechaSchema,
    precios: z
      .array(
        z.strictObject({
          onId: z.string().min(1),
          precio: PositivoONSchema,
          /** Monto operado en el día (en la moneda de la especie), si la tabla lo trae. */
          montoOperado: MontoOperadoONSchema.nullable().optional(),
          /** Monto operado de la especie en pesos de la misma ON, si la tabla lo trae. */
          montoOperadoPesos: MontoOperadoONSchema.nullable().optional(),
        }),
      )
      .min(1, { message: 'No hay precios para guardar' })
      .max(LIMITES_ON.flujos),
  })
  .refine((d) => new Set(d.precios.map((p) => p.onId)).size === d.precios.length, {
    path: ['precios'],
    message: 'Hay una ON repetida',
  });
export type CargarPreciosON = z.infer<typeof CargarPreciosONSchema>;

export const ResultadoCargaPreciosSchema = z.object({ actualizadas: z.number().int() });
export type ResultadoCargaPrecios = z.infer<typeof ResultadoCargaPreciosSchema>;

export const PrecioONSchema = z.object({
  precio: z.string(),
  /** Monto operado en el día del precio, en la moneda de la especie. null si no se sabe. */
  montoOperado: z.string().nullable(),
  /** Monto operado en pesos (la especie en pesos de la misma ON). null si no se sabe. */
  montoOperadoPesos: z.string().nullable(),
  moneda: MonedaSchema,
  fecha: FechaSchema,
  fuente: z.string(),
  /** Cuándo se guardó por última vez (ISO): la automática lo pisa varias veces por día. */
  actualizadoEn: z.string(),
});
export type PrecioON = z.infer<typeof PrecioONSchema>;

/** Lo que se calcula a la fecha con el último precio cargado (ver `@efe/shared/renta-fija`). */
export const AnalisisONSchema = z.object({
  fecha: FechaSchema,
  valorResidual: z.string(),
  interesesCorridos: z.string(),
  valorTecnico: z.string(),
  paridad: z.string().nullable(),
  tir: z.string().nullable(),
  durationMacaulay: z.string().nullable(),
  durationModificada: z.string().nullable(),
  proximoPago: FlujoONSchema.nullable(),
  vencida: z.boolean(),
});
export type AnalisisONApi = z.infer<typeof AnalisisONSchema>;

const ONBaseSchema = z.object({
  ticker: z.string(),
  nombre: z.string(),
  monedaEmision: MonedaEmisionONSchema,
  ley: LeyONSchema,
  monedaPago: MonedaPagoONSchema.nullable(),
  fechaEmision: FechaSchema.nullable(),
  fechaVencimiento: FechaSchema,
  tasaAnual: z.string(),
  tipoTasa: TipoTasaONSchema,
  descripcionTasa: z.string().nullable(),
  frecuencia: FrecuenciaPagoONSchema,
  amortizacion: z.string(),
  calificacion: z.string().nullable(),
  calificadora: z.string().nullable(),
  laminaMinima: z.string().nullable(),
  enMonitor: z.boolean(),
  enCurvaPrincipal: z.boolean(),
  precio: PrecioONSchema.nullable(),
});

export const ONAdminSchema = ONBaseSchema.extend({
  id: z.string(),
  emisor: EmisorSchema,
  notas: z.string().nullable(),
  publicada: z.boolean(),
  revisar: z.boolean(),
  camposRevisar: z.array(CampoRevisarONSchema),
  origenDatos: z.string().nullable(),
  motivoRevision: z.string().nullable(),
  flujos: z.array(FlujoONSchema),
  precios: z.array(PrecioONSchema),
  actualizadoEn: z.iso.datetime(),
});
export type ONAdmin = z.infer<typeof ONAdminSchema>;

/** GET /ons: publicadas, para el listado, la comparación y la curva. */
export const ONResumidaSchema = ONBaseSchema.extend({
  emisor: EmisorSchema.pick({ nombre: true, clasificacion: true, sector: true }),
  analisis: AnalisisONSchema,
  /** Meses (1 a 12) en los que paga en los próximos 12 meses. */
  mesesPago: z.array(z.number().int().min(1).max(12)),
});
export type ONResumida = z.infer<typeof ONResumidaSchema>;

/** GET /ons/:ticker */
export const ONDetalleSchema = ONBaseSchema.extend({
  emisor: EmisorSchema.omit({ id: true }),
  notas: z.string().nullable(),
  flujos: z.array(FlujoONSchema),
  analisis: AnalisisONSchema,
});
export type ONDetalle = z.infer<typeof ONDetalleSchema>;

/** GET /ons/calendario: qué ON pagan cada mes y cuánto, por cada 100 VN original. */
export const CalendarioONsQuerySchema = z.strictObject({
  /** "true": solo las del monitor de EFE. */
  monitor: z.enum(['true', 'false']).optional(),
});
export type CalendarioONsQuery = z.infer<typeof CalendarioONsQuerySchema>;

export const CalendarioONsSchema = z.object({
  desde: FechaSchema,
  meses: z.array(
    z.object({
      mes: z.string().regex(/^\d{4}-\d{2}$/),
      pagos: z.array(
        z.object({
          ticker: z.string(),
          emisor: z.string(),
          monedaPago: MonedaPagoONSchema.nullable(),
          fecha: FechaSchema,
          interes: z.string(),
          amortizacion: z.string(),
          total: z.string(),
        }),
      ),
    }),
  ),
});
export type CalendarioONs = z.infer<typeof CalendarioONsSchema>;

// --- Actualización de precios (automática cada 20 min en horario de mercado, o manual) ---

export const ORIGENES_ACTUALIZACION_PRECIOS = ['AUTOMATICA', 'MANUAL'] as const;
export type OrigenActualizacionPrecios = (typeof ORIGENES_ACTUALIZACION_PRECIOS)[number];
export const ETIQUETAS_ORIGEN_ACTUALIZACION: Readonly<Record<OrigenActualizacionPrecios, string>> =
  Object.freeze({ AUTOMATICA: 'Automática', MANUAL: 'Manual' });

/** OK: guardó precios. SIN_DATOS: la fuente no trajo ninguno de nuestras ON. ERROR: falló. */
export const ESTADOS_ACTUALIZACION_PRECIOS = ['OK', 'SIN_DATOS', 'ERROR'] as const;
export type EstadoActualizacionPrecios = (typeof ESTADOS_ACTUALIZACION_PRECIOS)[number];

export const ActualizacionPreciosSchema = z.object({
  en: z.string(),
  origen: z.enum(ORIGENES_ACTUALIZACION_PRECIOS),
  fuente: z.string(),
  estado: z.enum(ESTADOS_ACTUALIZACION_PRECIOS),
  actualizadas: z.number().int(),
  error: z.string().nullable(),
});
export type ActualizacionPrecios = z.infer<typeof ActualizacionPreciosSchema>;

/** GET /admin/ons/precios-automaticos */
export const EstadoPreciosAutomaticosSchema = z.object({
  activo: z.boolean(),
  /** Hay una fuente automática conectada (si no, el interruptor no hace nada). */
  fuenteConfigurada: z.boolean(),
  fuente: z.string().nullable(),
  intervaloMinutos: z.number().int(),
  apertura: z.string(),
  cierre: z.string(),
  enHorario: z.boolean(),
  /** Última vez que se guardaron precios, automática o manual. */
  ultimaActualizacion: ActualizacionPreciosSchema.nullable(),
  /** Último intento automático, aunque haya fallado. */
  ultimoIntento: ActualizacionPreciosSchema.nullable(),
});
export type EstadoPreciosAutomaticos = z.infer<typeof EstadoPreciosAutomaticosSchema>;

/** PUT /admin/ons/precios-automaticos */
export const ConfigPreciosAutomaticosSchema = z.strictObject({ activo: z.boolean() });
export type ConfigPreciosAutomaticos = z.infer<typeof ConfigPreciosAutomaticosSchema>;

/** GET /ons/precios-actualizados: lo que ve el usuario en la web. */
export const PreciosActualizadosSchema = z.object({
  ultimaActualizacion: z
    .object({
      en: z.string(),
      origen: z.enum(ORIGENES_ACTUALIZACION_PRECIOS),
      fuente: z.string(),
    })
    .nullable(),
});
export type PreciosActualizados = z.infer<typeof PreciosActualizadosSchema>;

/** GET /admin/ons/precios/iol: la tabla pública de IOL como texto, para el pegado de precios. */
export const TablaPreciosTraidaSchema = z.object({
  fuente: z.string(),
  /** Una fila por renglón, celdas separadas por tabulación (como al copiar la tabla). */
  texto: z.string(),
  filas: z.number().int(),
  traidaEn: z.string(),
});
export type TablaPreciosTraida = z.infer<typeof TablaPreciosTraidaSchema>;
