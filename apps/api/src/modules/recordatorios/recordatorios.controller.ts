import { Body, Controller, Delete, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/decoradores';
import type { UsuarioActual } from '../../common/auth/usuario-actual';
import { DispositivoPushDto } from './dto/dispositivo.dto';
import { RecordatoriosService } from './recordatorios.service';

/** Dispositivos que reciben los recordatorios por push. */
@ApiTags('usuarios')
@ApiBearerAuth()
@Controller('me/dispositivos')
export class RecordatoriosController {
  constructor(private readonly recordatorios: RecordatoriosService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  registrar(@CurrentUser() usuario: UsuarioActual, @Body() datos: DispositivoPushDto) {
    return this.recordatorios.registrarDispositivo(usuario.id, datos.token);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  quitar(@CurrentUser() usuario: UsuarioActual, @Body() datos: DispositivoPushDto) {
    return this.recordatorios.quitarDispositivo(usuario.id, datos.token);
  }
}
