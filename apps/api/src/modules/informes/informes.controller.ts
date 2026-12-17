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
import type { Informe, InformeAdmin, InformeResumido, Pagina } from '@efe/shared/schemas';
import { CurrentUser, RequiresFeature, Roles } from '../../common/auth/decoradores';
import { LIMITE_ADMIN } from '../../common/auth/limites';
import type { UsuarioActual } from '../../common/auth/usuario-actual';
import {
  GuardarInformeDto,
  InformeAdminDto,
  InformeDto,
  InformeResumidoDto,
  ListarInformesQueryDto,
  PublicacionInformeDto,
} from './dto/informes.dto';
import { InformesService } from './informes.service';

/** Informes publicados para los usuarios. Los Premium llegan sin cuerpo a quien no tiene el plan. */
@ApiTags('informes')
@ApiBearerAuth()
@RequiresFeature('informes')
@Controller('informes')
export class InformesController {
  constructor(private readonly informes: InformesService) {}

  @Get()
  @ApiOkResponse({ type: [InformeResumidoDto] })
  listar(
    @CurrentUser() usuario: UsuarioActual,
    @Query() q: ListarInformesQueryDto,
  ): Promise<Pagina<InformeResumido>> {
    return this.informes.listar(usuario.plan, q);
  }

  @Get(':slug')
  @ApiOkResponse({ type: InformeDto })
  obtener(@CurrentUser() usuario: UsuarioActual, @Param('slug') slug: string): Promise<Informe> {
    return this.informes.obtener(usuario.plan, slug);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Throttle(LIMITE_ADMIN)
@Controller('admin/informes')
export class InformesAdminController {
  constructor(private readonly informes: InformesService) {}

  @Get()
  @ApiOkResponse({ type: [InformeAdminDto] })
  listar(): Promise<InformeAdmin[]> {
    return this.informes.listarAdmin();
  }

  @Get(':id')
  @ApiOkResponse({ type: InformeAdminDto })
  obtener(@Param('id') id: string): Promise<InformeAdmin> {
    return this.informes.obtenerAdmin(id);
  }

  @Post()
  @ApiCreatedResponse({ type: InformeAdminDto })
  crear(@Body() datos: GuardarInformeDto): Promise<InformeAdmin> {
    return this.informes.crear(datos);
  }

  @Put(':id')
  @ApiOkResponse({ type: InformeAdminDto })
  editar(@Param('id') id: string, @Body() datos: GuardarInformeDto): Promise<InformeAdmin> {
    return this.informes.editar(id, datos);
  }

  @Put(':id/publicacion')
  @ApiOkResponse({ type: InformeAdminDto })
  publicar(@Param('id') id: string, @Body() datos: PublicacionInformeDto): Promise<InformeAdmin> {
    return this.informes.cambiarPublicacion(id, datos.publicado);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  eliminar(@Param('id') id: string): Promise<void> {
    return this.informes.eliminar(id);
  }
}
