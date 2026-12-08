import {
  ComentarioAdminSchema,
  ComentarioCreadoSchema,
  CrearComentarioSchema,
  ListarComentariosAdminQuerySchema,
  MarcarComentarioSchema,
} from '@efe/shared/schemas';
import { createZodDto } from 'nestjs-zod';

export class CrearComentarioDto extends createZodDto(CrearComentarioSchema) {}
export class ComentarioCreadoDto extends createZodDto(ComentarioCreadoSchema) {}
export class ListarComentariosAdminQueryDto extends createZodDto(
  ListarComentariosAdminQuerySchema,
) {}
export class ComentarioAdminDto extends createZodDto(ComentarioAdminSchema) {}
export class MarcarComentarioDto extends createZodDto(MarcarComentarioSchema) {}
