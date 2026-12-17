import { z } from 'zod';
import { PaginacionQuerySchema } from './base';

/**
 * Informes y análisis de EFE (Etapa 2, Insights). Los escribe Flor desde el admin y los leen
 * los usuarios en la web. El cuerpo es Markdown (títulos, negritas, listas, tablas); la web lo
 * muestra sin HTML crudo.
 */

/** Alineado con el enum `CategoriaInforme` de Prisma. */
export const CATEGORIAS_INFORME = [
  'ECONOMIA_ARGENTINA',
  'ECONOMIA_INTERNACIONAL',
  'MERCADO_DE_CAPITALES',
  'RENTA_FIJA',
  'RENTA_VARIABLE',
  'DOLAR_E_INFLACION',
  'POLITICA_MONETARIA',
  'EMPRESAS_Y_SECTORES',
] as const;
export type CategoriaInforme = (typeof CATEGORIAS_INFORME)[number];
export const CategoriaInformeSchema = z.enum(CATEGORIAS_INFORME);

export const ETIQUETAS_CATEGORIA_INFORME: Readonly<Record<CategoriaInforme, string>> =
  Object.freeze({
    ECONOMIA_ARGENTINA: 'Economía argentina',
    ECONOMIA_INTERNACIONAL: 'Economía internacional',
    MERCADO_DE_CAPITALES: 'Mercado de capitales',
    RENTA_FIJA: 'Renta fija',
    RENTA_VARIABLE: 'Renta variable',
    DOLAR_E_INFLACION: 'Dólar e inflación',
    POLITICA_MONETARIA: 'Política monetaria',
    EMPRESAS_Y_SECTORES: 'Empresas y sectores',
  });

/**
 * Quién puede leer el informe completo. TODOS = feature `informes` (todos los planes);
 * PREMIUM = feature `informes_exclusivos`. Sin acceso se ve el título y el resumen.
 */
export const ACCESOS_INFORME = ['TODOS', 'PREMIUM'] as const;
export type AccesoInforme = (typeof ACCESOS_INFORME)[number];
export const AccesoInformeSchema = z.enum(ACCESOS_INFORME);

export const LIMITES_INFORME = Object.freeze({ titulo: 160, resumen: 500, cuerpo: 100_000 });

// --- Admin -------------------------------------------------------------------------------

/** POST /admin/informes y PUT /admin/informes/:id. Se guarda como borrador o queda publicado. */
export const GuardarInformeSchema = z.strictObject({
  titulo: z
    .string()
    .trim()
    .min(1, { message: 'Falta el título' })
    .max(LIMITES_INFORME.titulo, {
      message: `El título puede tener hasta ${LIMITES_INFORME.titulo} caracteres`,
    }),
  resumen: z
    .string()
    .trim()
    .min(1, { message: 'Falta el resumen' })
    .max(LIMITES_INFORME.resumen, {
      message: `El resumen puede tener hasta ${LIMITES_INFORME.resumen} caracteres`,
    }),
  cuerpo: z
    .string()
    .trim()
    .min(1, { message: 'Falta el texto del informe' })
    .max(LIMITES_INFORME.cuerpo, { message: 'El informe es demasiado largo' }),
  categoria: CategoriaInformeSchema,
  acceso: AccesoInformeSchema.default('TODOS'),
});
export type GuardarInforme = z.input<typeof GuardarInformeSchema>;

export const InformeAdminSchema = z.object({
  id: z.string(),
  slug: z.string(),
  titulo: z.string(),
  resumen: z.string(),
  cuerpo: z.string(),
  categoria: CategoriaInformeSchema,
  acceso: AccesoInformeSchema,
  /** null = borrador. */
  publicadoEn: z.iso.datetime().nullable(),
  creadoEn: z.iso.datetime(),
  actualizadoEn: z.iso.datetime(),
});
export type InformeAdmin = z.infer<typeof InformeAdminSchema>;

/** PUT /admin/informes/:id/publicacion */
export const PublicacionInformeSchema = z.strictObject({ publicado: z.boolean() });
export type PublicacionInforme = z.infer<typeof PublicacionInformeSchema>;

// --- Usuarios ----------------------------------------------------------------------------

/** GET /informes: publicados, del más nuevo al más viejo. */
export const ListarInformesQuerySchema = PaginacionQuerySchema.extend({
  categoria: CategoriaInformeSchema.optional(),
});
export type ListarInformesQuery = z.infer<typeof ListarInformesQuerySchema>;

export const InformeResumidoSchema = z.object({
  slug: z.string(),
  titulo: z.string(),
  resumen: z.string(),
  categoria: CategoriaInformeSchema,
  acceso: AccesoInformeSchema,
  publicadoEn: z.iso.datetime(),
  /** true si el plan del usuario no alcanza para leerlo completo. */
  bloqueado: z.boolean(),
});
export type InformeResumido = z.infer<typeof InformeResumidoSchema>;

/** GET /informes/:slug. Si está bloqueado, `cuerpo` viene null. */
export const InformeSchema = InformeResumidoSchema.extend({ cuerpo: z.string().nullable() });
export type Informe = z.infer<typeof InformeSchema>;
