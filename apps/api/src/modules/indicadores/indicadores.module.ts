import { Module } from '@nestjs/common';
import { AdminIndicadoresController, IndicadoresController } from './indicadores.controller';
import {
  IndicadoresService,
  PROVEEDORES_DIARIOS,
  PROVEEDORES_HISTORICOS,
} from './indicadores.service';
import { DolarApiProveedor } from './proveedores/dolarapi';
import { ArgentinaDatosHistoricoDolarProveedor } from './proveedores/historico';
import { ArgentinaDatosIpcProveedor, SeriesTiempoIpcProveedor } from './proveedores/ipc';
import { ProveedorConRespaldo } from './proveedores/respaldo';

/**
 * Fuentes confirmadas por Elías (27/11/2026, ver docs/fuentes-indicadores.md):
 * dólares desde DolarApi (oficial incluido), IPC desde Series de Tiempo (INDEC) con
 * ArgentinaDatos de respaldo, job cada 3 horas.
 */
@Module({
  controllers: [IndicadoresController, AdminIndicadoresController],
  providers: [
    IndicadoresService,
    {
      provide: PROVEEDORES_DIARIOS,
      useFactory: () => [
        new DolarApiProveedor(),
        new ProveedorConRespaldo(
          new SeriesTiempoIpcProveedor(12),
          new ArgentinaDatosIpcProveedor(12),
        ),
      ],
    },
    {
      provide: PROVEEDORES_HISTORICOS,
      useFactory: () => [
        new ArgentinaDatosHistoricoDolarProveedor(90),
        new ProveedorConRespaldo(
          new SeriesTiempoIpcProveedor(24),
          new ArgentinaDatosIpcProveedor(24),
        ),
      ],
    },
  ],
  exports: [IndicadoresService],
})
export class IndicadoresModule {}
