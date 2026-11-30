import { z } from 'zod';
import { CODIGOS_INDICADOR } from '../indicadores';
import { FechaSchema, PeriodoSchema } from './base';

export const CodigoIndicadorSchema = z.enum(CODIGOS_INDICADOR);

/** Un valor con su trazabilidad (ARCHITECTURE §1.6): fecha del dato y fuente siempre visibles. */
export const DatoIndicadorSchema = z.object({
  valor: z.string(),
  /** Fecha a la que corresponde el dato (no la de obtención). */
  fecha: FechaSchema,
  fuente: z.string(),
  urlFuente: z.string().nullable(),
});
export type DatoIndicador = z.infer<typeof DatoIndicadorSchema>;

export const CASAS_DOLAR = ['oficial', 'mep', 'ccl'] as const;
export type CasaDolar = (typeof CASAS_DOLAR)[number];

export const DolarPanelSchema = z.object({
  casa: z.enum(CASAS_DOLAR),
  nombre: z.string(),
  compra: DatoIndicadorSchema.nullable(),
  venta: DatoIndicadorSchema.nullable(),
  /** Variación % de la venta contra el valor anterior guardado (día hábil previo). */
  variacionVenta: z.string().nullable(),
  /** Brecha % contra el oficial (venta). null para el oficial. */
  brecha: z.string().nullable(),
});
export type DolarPanel = z.infer<typeof DolarPanelSchema>;

/** GET /indicadores (público). */
export const PanelIndicadoresSchema = z.object({
  dolares: z.array(DolarPanelSchema),
  inflacion: z.object({
    /** Último IPC mensual publicado, en %. */
    mensual: DatoIndicadorSchema.extend({
      periodo: PeriodoSchema,
      /** Diferencia en puntos porcentuales contra el mes anterior. */
      diferenciaPuntos: z.string().nullable(),
    }).nullable(),
    /** Acumulado del año calendario del último dato (enero a ese mes), en %. */
    acumuladoAnio: z
      .object({
        valor: z.string(),
        anio: z.number().int(),
        hasta: PeriodoSchema,
        meses: z.number().int(),
      })
      .nullable(),
  }),
});
export type PanelIndicadores = z.infer<typeof PanelIndicadoresSchema>;

/** GET /indicadores/:codigo/historico */
export const HistoricoQuerySchema = z
  .object({ desde: FechaSchema.optional(), hasta: FechaSchema.optional() })
  .refine((d) => !d.desde || !d.hasta || d.desde <= d.hasta, {
    message: '"desde" no puede ser posterior a "hasta"',
    path: ['desde'],
  });
export type HistoricoQuery = z.infer<typeof HistoricoQuerySchema>;

export const HistoricoIndicadorSchema = z.object({
  codigo: CodigoIndicadorSchema,
  desde: FechaSchema,
  hasta: FechaSchema,
  puntos: z.array(z.object({ fecha: FechaSchema, valor: z.string(), fuente: z.string() })),
});
export type HistoricoIndicador = z.infer<typeof HistoricoIndicadorSchema>;

// --- Admin -------------------------------------------------------------------------------

export const FUENTE_CARGA_MANUAL = 'Carga manual EFE';

/** PUT /admin/indicadores: corrige (o carga) el valor de un día. Queda auditado. */
export const CorregirIndicadorSchema = z.strictObject({
  codigo: CodigoIndicadorSchema,
  fecha: FechaSchema,
  /** Positivo, hasta 6 decimales (IPC puede ser negativo en deflación). */
  valor: z.string().regex(/^-?\d{1,12}(\.\d{1,6})?$/, {
    message: 'Valor inválido (número con hasta 6 decimales, ej. 1663.5)',
  }),
});
export type CorregirIndicador = z.infer<typeof CorregirIndicadorSchema>;

export const ListarIndicadoresAdminQuerySchema = z.object({
  codigo: CodigoIndicadorSchema.optional(),
  desde: FechaSchema.optional(),
  hasta: FechaSchema.optional(),
});
export type ListarIndicadoresAdminQuery = z.infer<typeof ListarIndicadoresAdminQuerySchema>;

export const IndicadorAdminSchema = z.object({
  id: z.string(),
  codigo: CodigoIndicadorSchema,
  fecha: FechaSchema,
  valor: z.string(),
  fuente: z.string(),
  urlFuente: z.string().nullable(),
  obtenidoEn: z.iso.datetime(),
});
export type IndicadorAdmin = z.infer<typeof IndicadorAdminSchema>;
