import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  CalendarioONs,
  EmisorAdmin,
  ONAdmin,
  ONDetalle,
  ONResumida,
  ResultadoCargaPrecios,
} from '@efe/shared/schemas';
import { RequiresFeature, Roles } from '../../common/auth/decoradores';
import { LIMITE_ADMIN } from '../../common/auth/limites';
import {
  CalendarioONsDto,
  CalendarioONsQueryDto,
  CargarPrecioONDto,
  CargarPreciosONDto,
  EmisorAdminDto,
  GuardarEmisorDto,
  GuardarONDto,
  ONAdminDto,
  ONDetalleDto,
  ONResumidaDto,
  ResultadoCargaPreciosDto,
} from './dto/obligaciones.dto';
import { ObligacionesService } from './obligaciones.service';

/** Analizador de ON para los usuarios (feature `analizador_on`). */
@ApiTags('obligaciones')
@ApiBearerAuth()
@RequiresFeature('analizador_on')
@Controller('ons')
export class ObligacionesController {
  constructor(private readonly ons: ObligacionesService) {}

  @Get()
  @ApiOkResponse({ type: [ONResumidaDto] })
  listar(): Promise<ONResumida[]> {
    return this.ons.listar();
  }

  /** Antes que `:ticker` para que "calendario" no se lea como un ticker. */
  @Get('calendario')
  @ApiOkResponse({ type: CalendarioONsDto })
  calendario(@Query() query: CalendarioONsQueryDto): Promise<CalendarioONs> {
    return this.ons.calendario(query.monitor === 'true');
  }

  @Get(':ticker')
  @ApiOkResponse({ type: ONDetalleDto })
  obtener(@Param('ticker') ticker: string): Promise<ONDetalle> {
    return this.ons.obtener(ticker);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Throttle(LIMITE_ADMIN)
@Controller('admin/emisores')
export class EmisoresAdminController {
  constructor(private readonly ons: ObligacionesService) {}

  @Get()
  @ApiOkResponse({ type: [EmisorAdminDto] })
  listar(): Promise<EmisorAdmin[]> {
    return this.ons.listarEmisores();
  }

  @Post()
  @ApiCreatedResponse({ type: EmisorAdminDto })
  crear(@Body() datos: GuardarEmisorDto): Promise<EmisorAdmin> {
    return this.ons.crearEmisor(datos);
  }

  @Put(':id')
  @ApiOkResponse({ type: EmisorAdminDto })
  editar(@Param('id') id: string, @Body() datos: GuardarEmisorDto): Promise<EmisorAdmin> {
    return this.ons.editarEmisor(id, datos);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  eliminar(@Param('id') id: string): Promise<void> {
    return this.ons.eliminarEmisor(id);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Throttle(LIMITE_ADMIN)
@Controller('admin/ons')
export class ObligacionesAdminController {
  constructor(private readonly ons: ObligacionesService) {}

  @Get()
  @ApiOkResponse({ type: [ONAdminDto] })
  listar(): Promise<ONAdmin[]> {
    return this.ons.listarAdmin();
  }

  @Get(':id')
  @ApiOkResponse({ type: ONAdminDto })
  obtener(@Param('id') id: string): Promise<ONAdmin> {
    return this.ons.obtenerAdmin(id);
  }

  @Post()
  @ApiCreatedResponse({ type: ONAdminDto })
  crear(@Body() datos: GuardarONDto): Promise<ONAdmin> {
    return this.ons.crear(datos);
  }

  @Put(':id')
  @ApiOkResponse({ type: ONAdminDto })
  editar(@Param('id') id: string, @Body() datos: GuardarONDto): Promise<ONAdmin> {
    return this.ons.editar(id, datos);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  eliminar(@Param('id') id: string): Promise<void> {
    return this.ons.eliminar(id);
  }

  /** Varios precios del mismo día, leídos de la tabla de cotizaciones pegada en el admin. */
  @Post('precios')
  @ApiCreatedResponse({ type: ResultadoCargaPreciosDto })
  cargarPrecios(@Body() datos: CargarPreciosONDto): Promise<ResultadoCargaPrecios> {
    return this.ons.cargarPrecios(datos);
  }

  @Post(':id/precios')
  @ApiCreatedResponse({ type: ONAdminDto })
  cargarPrecio(@Param('id') id: string, @Body() datos: CargarPrecioONDto): Promise<ONAdmin> {
    return this.ons.cargarPrecio(id, datos);
  }

  @Delete(':id/precios/:fecha')
  @ApiOkResponse({ type: ONAdminDto })
  eliminarPrecio(@Param('id') id: string, @Param('fecha') fecha: string): Promise<ONAdmin> {
    return this.ons.eliminarPrecio(id, fecha);
  }
}
