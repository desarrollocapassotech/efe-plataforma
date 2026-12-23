import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/auth/decoradores';
import type { Response } from 'express';
import { HealthService, type EstadoApi, type EstadoHealth } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** No consulta la base a propósito: Render llama cada pocos segundos y Neon no se suspendería nunca. */
  @Get()
  @Public()
  @SkipThrottle()
  @ApiOperation({ summary: 'Estado de la API (sin consultar la base)' })
  check(): EstadoApi {
    return this.health.api();
  }

  @Get('db')
  @Public()
  @ApiOperation({ summary: 'Estado de la API y de la base de datos' })
  async checkDb(@Res({ passthrough: true }) res: Response): Promise<EstadoHealth> {
    const estado = await this.health.estado();
    // 503 si la base no responde. Para controles manuales: no usarlo en monitores automáticos.
    if (estado.db !== 'ok') res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return estado;
  }
}
