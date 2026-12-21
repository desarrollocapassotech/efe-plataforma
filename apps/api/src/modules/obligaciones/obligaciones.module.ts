import { Module } from '@nestjs/common';
import {
  EmisoresAdminController,
  ObligacionesAdminController,
  ObligacionesController,
} from './obligaciones.controller';
import { AvisosPagosService } from './avisos-pagos.service';
import { ObligacionesService } from './obligaciones.service';

@Module({
  controllers: [ObligacionesController, EmisoresAdminController, ObligacionesAdminController],
  providers: [ObligacionesService, AvisosPagosService],
  exports: [AvisosPagosService],
})
export class ObligacionesModule {}
