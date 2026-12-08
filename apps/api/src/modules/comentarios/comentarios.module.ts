import { Module } from '@nestjs/common';
import { ComentariosAdminController, ComentariosController } from './comentarios.controller';
import { ComentariosService } from './comentarios.service';

@Module({
  controllers: [ComentariosController, ComentariosAdminController],
  providers: [ComentariosService],
})
export class ComentariosModule {}
