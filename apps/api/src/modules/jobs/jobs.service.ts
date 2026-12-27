import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception';
import { IndicadoresService } from '../indicadores/indicadores.service';
import { AvisosPagosService } from '../obligaciones/avisos-pagos.service';
import { PreciosAutomaticosService } from '../obligaciones/precios/precios-automaticos.service';
import { RecordatoriosService } from '../recordatorios/recordatorios.service';
import { RecurrenciasService } from '../recurrencias/recurrencias.service';
import { UsuariosService } from '../usuarios/usuarios.service';

export interface ResultadoJob {
  job: string;
  duracionMs: number;
  [dato: string]: unknown;
}

/**
 * Jobs disparados por cron externo (GitHub Actions, ARCHITECTURE §8).
 * `indicadores-historico` es la carga inicial (se corre una vez a mano).
 * `purgar-cuentas` borra las cuentas dadas de baja hace más de 30 días.
 * `recordatorio-gastos` (21 h) y `recordatorios-matutinos` (10 h) mandan los push.
 * `avisos-ons` (9 h, días hábiles) manda por mail a los admins los pagos de ONs de la semana.
 * `precios-ons` (cada 20 min, días hábiles) actualiza los precios de las ON si el interruptor
 *   del admin está prendido y es horario de mercado; si no, no hace nada.
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  private readonly jobs: Record<string, () => Promise<Record<string, unknown>>> = {
    recurrencias: async () => ({ ...(await this.recurrencias.materializarTodas()) }),
    indicadores: async () => ({ ...(await this.indicadores.ingestar()) }),
    'purgar-cuentas': async () => ({ ...(await this.usuarios.purgar()) }),
    'indicadores-historico': async () => ({
      ...(await this.indicadores.ingestar(this.indicadores.proveedoresHistoricos())),
    }),
    'recordatorio-gastos': async () => ({ ...(await this.recordatorios.gastos()) }),
    'recordatorios-matutinos': async () => ({ ...(await this.recordatorios.matutinos()) }),
    'avisos-ons': async () => ({ ...(await this.avisosPagos.avisar()) }),
    'precios-ons': async () => ({ ...(await this.preciosOns.actualizarProgramado()) }),
  };

  constructor(
    private readonly recurrencias: RecurrenciasService,
    private readonly indicadores: IndicadoresService,
    private readonly usuarios: UsuariosService,
    private readonly recordatorios: RecordatoriosService,
    private readonly avisosPagos: AvisosPagosService,
    private readonly preciosOns: PreciosAutomaticosService,
  ) {}

  async ejecutar(job: string): Promise<ResultadoJob> {
    const correr = this.jobs[job];
    if (!correr) {
      throw new AppException('JOB_DESCONOCIDO', `No existe el job "${job}"`, HttpStatus.NOT_FOUND);
    }
    const inicio = Date.now();
    this.logger.log(`Job "${job}": inicio`);
    try {
      const resultado = await correr();
      const duracionMs = Date.now() - inicio;
      this.logger.log({ job, duracionMs, ...resultado }, `Job "${job}": fin`);
      return { job, duracionMs, ...resultado };
    } catch (error) {
      this.logger.error(
        `Job "${job}" falló después de ${Date.now() - inicio} ms: ${error instanceof Error ? error.stack : String(error)}`,
      );
      throw error;
    }
  }
}
