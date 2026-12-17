import { Module } from '@nestjs/common';
import { InformesAdminController, InformesController } from './informes.controller';
import { InformesService } from './informes.service';

@Module({
  controllers: [InformesController, InformesAdminController],
  providers: [InformesService],
})
export class InformesModule {}
