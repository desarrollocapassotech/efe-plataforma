import { Module } from '@nestjs/common';
import {
  EmisoresAdminController,
  ObligacionesAdminController,
  ObligacionesController,
} from './obligaciones.controller';
import { ObligacionesService } from './obligaciones.service';

@Module({
  controllers: [ObligacionesController, EmisoresAdminController, ObligacionesAdminController],
  providers: [ObligacionesService],
})
export class ObligacionesModule {}
