import { Module } from '@nestjs/common';
import {
  EmisoresAdminController,
  ObligacionesAdminController,
  ObligacionesController,
} from './obligaciones.controller';
import { AvisosPagosService } from './avisos-pagos.service';
import { ObligacionesService } from './obligaciones.service';
import { ConfigService } from '../../config/config.service';
import { crearFuentePrecios } from './precios/crear-fuente';
import { FuentePreciosON } from './precios/fuente-precios';
import { PreciosAutomaticosService } from './precios/precios-automaticos.service';

@Module({
  controllers: [ObligacionesController, EmisoresAdminController, ObligacionesAdminController],
  providers: [
    ObligacionesService,
    AvisosPagosService,
    PreciosAutomaticosService,
    { provide: FuentePreciosON, inject: [ConfigService], useFactory: crearFuentePrecios },
  ],
  exports: [AvisosPagosService, PreciosAutomaticosService],
})
export class ObligacionesModule {}
