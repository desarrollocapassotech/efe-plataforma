import { Module } from '@nestjs/common';
import { IndicadoresModule } from '../indicadores/indicadores.module';
import { ObligacionesModule } from '../obligaciones/obligaciones.module';
import { RecordatoriosModule } from '../recordatorios/recordatorios.module';
import { RecurrenciasModule } from '../recurrencias/recurrencias.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { JobsSecretGuard } from './jobs-secret.guard';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [
    RecurrenciasModule,
    IndicadoresModule,
    UsuariosModule,
    RecordatoriosModule,
    ObligacionesModule,
  ],
  controllers: [JobsController],
  providers: [JobsService, JobsSecretGuard],
})
export class JobsModule {}
