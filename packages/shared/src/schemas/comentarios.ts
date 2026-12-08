import { z } from 'zod';

/** POST /comentarios: duda o sugerencia de un usuario. */
export const CrearComentarioSchema = z.strictObject({
  texto: z
    .string()
    .trim()
    .min(1, { message: 'Falta escribir el comentario' })
    .max(2000, { message: 'El comentario puede tener hasta 2000 caracteres' }),
  /** Ruta desde la que se mandó (contexto para el equipo). */
  pantalla: z.string().max(200).nullable().optional(),
});
export type CrearComentario = z.input<typeof CrearComentarioSchema>;

export const ComentarioCreadoSchema = z.object({ id: z.string(), creadoEn: z.iso.datetime() });
export type ComentarioCreado = z.infer<typeof ComentarioCreadoSchema>;

/** GET /admin/comentarios */
export const ListarComentariosAdminQuerySchema = z.object({
  soloNoLeidos: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type ListarComentariosAdminQuery = z.infer<typeof ListarComentariosAdminQuerySchema>;

export const ComentarioAdminSchema = z.object({
  id: z.string(),
  texto: z.string(),
  pantalla: z.string().nullable(),
  creadoEn: z.iso.datetime(),
  leidoEn: z.iso.datetime().nullable(),
  usuario: z.object({ id: z.string(), email: z.string(), nombre: z.string().nullable() }),
});
export type ComentarioAdmin = z.infer<typeof ComentarioAdminSchema>;

/** PATCH /admin/comentarios/:id */
export const MarcarComentarioSchema = z.strictObject({ leido: z.boolean() });
export type MarcarComentario = z.infer<typeof MarcarComentarioSchema>;
