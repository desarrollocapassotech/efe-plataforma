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
  EstadoPreciosAutomaticos,
  PreciosActualizados,
  EmisorAdmin,
  ONAdmin,
  ONDetalle,
  ONResumida,
  ResultadoCargaPrecios,
  TablaPreciosTraida,
} from '@efe/shared/schemas';
import { CurrentUser, RequiresFeature, Roles } from '../../common/auth/decoradores';
import type { UsuarioActual } from '../../common/auth/usuario-actual';
import { NOMBRE_FUENTE_IOL, textoDeFilas, traerFilasIOL } from './precios/iol';
import { PreciosAutomaticosService } from './precios/precios-automaticos.service';
import { LIMITE_ADMIN } from '../../common/auth/limites';
import {
  CalendarioONsDto,
  CalendarioONsQueryDto,
  CargarPrecioONDto,
  CargarPreciosONDto,
  ConfigPreciosAutomaticosDto,
  EstadoPreciosAutomaticosDto,
  PreciosActualizadosDto,
  EmisorAdminDto,
  GuardarEmisorDto,
  GuardarONDto,
  ONAdminDto,
  ONDetalleDto,
  ONResumidaDto,
  ResultadoCargaPreciosDto,
  TablaPreciosTraidaDto,
} from './dto/obligaciones.dto';
import { ObligacionesService } from './obligaciones.service';

/** Analizador de ON para los usuarios (feature `analizador_on`). */
@ApiTags('obligaciones')
@ApiBearerAuth()
@RequiresFeature('analizador_on')
@Controller('ons')
export class ObligacionesController {
  constructor(
    private readonly ons: ObligacionesService,
    private readonly precios: PreciosAutomaticosService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ONResumidaDto] })
  listar(): Promise<ONResumida[]> {
    return this.ons.listar();
  }

  /** Cuándo se actualizaron los precios por última vez. Antes que `:ticker`. */
  @Get('precios-actualizados')
  @ApiOkResponse({ type: PreciosActualizadosDto })
  preciosActualizados(): Promise<PreciosActualizados> {
    return this.precios.publico();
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
  constructor(
    private readonly ons: ObligacionesService,
    private readonly precios: PreciosAutomaticosService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ONAdminDto] })
  listar(): Promise<ONAdmin[]> {
    return this.ons.listarAdmin();
  }

  /** Interruptor y última actualización. Antes que `:id`. */
  @Get('precios-automaticos')
  @ApiOkResponse({ type: EstadoPreciosAutomaticosDto })
  estadoPrecios(): Promise<EstadoPreciosAutomaticos> {
    return this.precios.estado();
  }

  @Put('precios-automaticos')
  @ApiOkResponse({ type: EstadoPreciosAutomaticosDto })
  configurarPrecios(
    @CurrentUser() usuario: UsuarioActual,
    @Body() datos: ConfigPreciosAutomaticosDto,
  ): Promise<EstadoPreciosAutomaticos> {
    return this.precios.configurar(datos, usuario.id);
  }

  /** Trae los precios de la fuente automática ya, aunque esté apagada o fuera de horario. */
  @Post('precios-automaticos/ahora')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: EstadoPreciosAutomaticosDto })
  actualizarAhora(@CurrentUser() usuario: UsuarioActual): Promise<EstadoPreciosAutomaticos> {
    return this.precios.actualizarAhora(usuario.id);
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

  /**
   * La tabla pública de cotizaciones de IOL como texto, para que el admin la lea igual que una
   * pegada a mano y Flor confirme antes de guardar.
   */
  @Get('precios/iol')
  @ApiOkResponse({ type: TablaPreciosTraidaDto })
  async tablaIOL(): Promise<TablaPreciosTraida> {
    const filas = await traerFilasIOL();
    return {
      fuente: NOMBRE_FUENTE_IOL,
      texto: textoDeFilas(filas),
      filas: filas.length,
      traidaEn: new Date().toISOString(),
    };
  }

  /** Varios precios del mismo día, leídos de la tabla de cotizaciones pegada en el admin. */
  @Post('precios')
  @ApiCreatedResponse({ type: ResultadoCargaPreciosDto })
  cargarPrecios(
    @CurrentUser() usuario: UsuarioActual,
    @Body() datos: CargarPreciosONDto,
  ): Promise<ResultadoCargaPrecios> {
    return this.ons.cargarPrecios(datos, usuario.id);
  }

  @Post(':id/precios')
  @ApiCreatedResponse({ type: ONAdminDto })
  cargarPrecio(
    @CurrentUser() usuario: UsuarioActual,
    @Param('id') id: string,
    @Body() datos: CargarPrecioONDto,
  ): Promise<ONAdmin> {
    return this.ons.cargarPrecio(id, datos, usuario.id);
  }

  @Delete(':id/precios/:fecha')
  @ApiOkResponse({ type: ONAdminDto })
  eliminarPrecio(@Param('id') id: string, @Param('fecha') fecha: string): Promise<ONAdmin> {
    return this.ons.eliminarPrecio(id, fecha);
  }
}
