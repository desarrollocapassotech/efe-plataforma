import { Module } from '@nestjs/common';
import { TarjetasModule } from '../tarjetas/tarjetas.module';
import { ResumenController } from './resumen.controller';
import { ResumenService } from './resumen.service';

@Module({
  imports: [TarjetasModule],
  controllers: [ResumenController],
  providers: [ResumenService],
})
export class ResumenModule {}
