import {
  GuardarInformeSchema,
  InformeAdminSchema,
  InformeResumidoSchema,
  InformeSchema,
  ListarInformesQuerySchema,
  PublicacionInformeSchema,
} from '@efe/shared/schemas';
import { createZodDto } from 'nestjs-zod';

export class GuardarInformeDto extends createZodDto(GuardarInformeSchema) {}
export class InformeAdminDto extends createZodDto(InformeAdminSchema) {}
export class PublicacionInformeDto extends createZodDto(PublicacionInformeSchema) {}
export class ListarInformesQueryDto extends createZodDto(ListarInformesQuerySchema) {}
export class InformeResumidoDto extends createZodDto(InformeResumidoSchema) {}
export class InformeDto extends createZodDto(InformeSchema) {}
