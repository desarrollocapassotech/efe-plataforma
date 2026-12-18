import {
  CargarPrecioONSchema,
  EmisorAdminSchema,
  GuardarEmisorSchema,
  GuardarONSchema,
  ONAdminSchema,
  ONDetalleSchema,
  ONResumidaSchema,
} from '@efe/shared/schemas';
import { createZodDto } from 'nestjs-zod';

export class GuardarEmisorDto extends createZodDto(GuardarEmisorSchema) {}
export class EmisorAdminDto extends createZodDto(EmisorAdminSchema) {}
export class GuardarONDto extends createZodDto(GuardarONSchema) {}
export class CargarPrecioONDto extends createZodDto(CargarPrecioONSchema) {}
export class ONAdminDto extends createZodDto(ONAdminSchema) {}
export class ONResumidaDto extends createZodDto(ONResumidaSchema) {}
export class ONDetalleDto extends createZodDto(ONDetalleSchema) {}
