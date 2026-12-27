import {
  CalendarioONsQuerySchema,
  CalendarioONsSchema,
  CargarPrecioONSchema,
  CargarPreciosONSchema,
  ConfigPreciosAutomaticosSchema,
  EstadoPreciosAutomaticosSchema,
  PreciosActualizadosSchema,
  EmisorAdminSchema,
  GuardarEmisorSchema,
  GuardarONSchema,
  ONAdminSchema,
  ONDetalleSchema,
  ONResumidaSchema,
  ResultadoCargaPreciosSchema,
  TablaPreciosTraidaSchema,
} from '@efe/shared/schemas';
import { createZodDto } from 'nestjs-zod';

export class GuardarEmisorDto extends createZodDto(GuardarEmisorSchema) {}
export class EmisorAdminDto extends createZodDto(EmisorAdminSchema) {}
export class GuardarONDto extends createZodDto(GuardarONSchema) {}
export class CargarPrecioONDto extends createZodDto(CargarPrecioONSchema) {}
export class ONAdminDto extends createZodDto(ONAdminSchema) {}
export class ONResumidaDto extends createZodDto(ONResumidaSchema) {}
export class ONDetalleDto extends createZodDto(ONDetalleSchema) {}
export class CargarPreciosONDto extends createZodDto(CargarPreciosONSchema) {}
export class ResultadoCargaPreciosDto extends createZodDto(ResultadoCargaPreciosSchema) {}
export class CalendarioONsQueryDto extends createZodDto(CalendarioONsQuerySchema) {}
export class CalendarioONsDto extends createZodDto(CalendarioONsSchema) {}
export class EstadoPreciosAutomaticosDto extends createZodDto(EstadoPreciosAutomaticosSchema) {}
export class ConfigPreciosAutomaticosDto extends createZodDto(ConfigPreciosAutomaticosSchema) {}
export class PreciosActualizadosDto extends createZodDto(PreciosActualizadosSchema) {}
export class TablaPreciosTraidaDto extends createZodDto(TablaPreciosTraidaSchema) {}
