import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { ComentarioAdmin, ComentarioCreado } from '@efe/shared/schemas';
import { CurrentUser, Roles } from '../../common/auth/decoradores';
import { LIMITE_ADMIN } from '../../common/auth/limites';
import type { UsuarioActual } from '../../common/auth/usuario-actual';
import { ComentariosService } from './comentarios.service';
import {
  ComentarioAdminDto,
  ComentarioCreadoDto,
  CrearComentarioDto,
  ListarComentariosAdminQueryDto,
  MarcarComentarioDto,
} from './dto/comentarios.dto';

/**
 * "Dejar un comentario": cualquier usuario con sesión (no depende del plan). Límite bajo
 * para evitar spam.
 */
@ApiTags('comentarios')
@ApiBearerAuth()
@Controller('comentarios')
export class ComentariosController {
  constructor(private readonly comentarios: ComentariosService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOkResponse({ type: ComentarioCreadoDto })
  crear(
    @CurrentUser() usuario: UsuarioActual,
    @Body() datos: CrearComentarioDto,
  ): Promise<ComentarioCreado> {
    return this.comentarios.crear(usuario.id, datos);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Throttle(LIMITE_ADMIN)
@Controller('admin/comentarios')
export class ComentariosAdminController {
  constructor(private readonly comentarios: ComentariosService) {}

  @Get()
  @ApiOkResponse({ type: [ComentarioAdminDto] })
  listar(@Query() q: ListarComentariosAdminQueryDto): Promise<ComentarioAdmin[]> {
    return this.comentarios.listarAdmin(q);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  marcar(@Param('id') id: string, @Body() datos: MarcarComentarioDto): Promise<void> {
    return this.comentarios.marcar(id, datos.leido);
  }
}
