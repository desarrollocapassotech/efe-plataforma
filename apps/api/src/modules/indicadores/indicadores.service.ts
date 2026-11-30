import { Inject, Injectable, Logger } from '@nestjs/common';
import { variacionPorcentual } from '@efe/shared/dinero';
import { hoy, periodoDe, sumarDias } from '@efe/shared/fechas';
import {
  brecha,
  type CodigoIndicador,
  diferenciaEnPuntos,
  esCodigoIndicador,
  inflacionAcumulada,
} from '@efe/shared/indicadores';
import {
  type CasaDolar,
  type CorregirIndicador,
  type DatoIndicador,
  FUENTE_CARGA_MANUAL,
  type HistoricoIndicador,
  type HistoricoQuery,
  type IndicadorAdmin,
  type ListarIndicadoresAdminQuery,
  type PanelIndicadores,
} from '@efe/shared/schemas';
import type { Indicador, Prisma } from '@prisma/client';
import { AppException } from '../../common/errors/app.exception';
import { fechaADb, fechaDeDb } from '../../common/fechas';
import { PrismaService } from '../../prisma/prisma.service';
import type { ProveedorIndicadores, ValorIndicador } from './proveedores/tipos';

export const PROVEEDORES_DIARIOS = Symbol('PROVEEDORES_DIARIOS');
export const PROVEEDORES_HISTORICOS = Symbol('PROVEEDORES_HISTORICOS');

const CACHE_MS = 5 * 60 * 1000;

const DOLARES: {
  casa: CasaDolar;
  nombre: string;
  compra: CodigoIndicador;
  venta: CodigoIndicador;
}[] = [
  {
    casa: 'oficial',
    nombre: 'Oficial',
    compra: 'DOLAR_OFICIAL_COMPRA',
    venta: 'DOLAR_OFICIAL_VENTA',
  },
  { casa: 'mep', nombre: 'MEP', compra: 'DOLAR_MEP_COMPRA', venta: 'DOLAR_MEP_VENTA' },
  {
    casa: 'ccl',
    nombre: 'Contado con liquidación',
    compra: 'DOLAR_CCL_COMPRA',
    venta: 'DOLAR_CCL_VENTA',
  },
];

const valor = (i: Pick<Indicador, 'valor'>) => {
  const v = i.valor.toString();
  return v;
};

function aDato(i: Indicador): DatoIndicador {
  return { valor: valor(i), fecha: fechaDeDb(i.fecha), fuente: i.fuente, urlFuente: i.urlFuente };
}

export interface ResultadoIngesta {
  guardados: number;
  /** Valores que no se pisaron porque los corrigió un admin. */
  manualesRespetados: number;
  proveedores: { nombre: string; ok: boolean; valores: number; error?: string }[];
}

@Injectable()
export class IndicadoresService {
  private readonly logger = new Logger(IndicadoresService.name);
  private cachePanel: { expira: number; panel: PanelIndicadores } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PROVEEDORES_DIARIOS) private readonly diarios: ProveedorIndicadores[],
    @Inject(PROVEEDORES_HISTORICOS) private readonly historicos: ProveedorIndicadores[],
  ) {}

  /** Job `indicadores`: corre todas las fuentes en paralelo; si una falla, las demás siguen. */
  ingestar(): Promise<ResultadoIngesta> {
    return this.correr(this.diarios);
  }

  /** Job `indicadores-historico` (una sola vez): 90 días de dólares y 24 meses de IPC. */
  cargarHistorico(): Promise<ResultadoIngesta> {
    return this.correr(this.historicos);
  }

  private async correr(proveedores: ProveedorIndicadores[]): Promise<ResultadoIngesta> {
    const resultados = await Promise.allSettled(proveedores.map((p) => p.obtener()));
    const resultado: ResultadoIngesta = { guardados: 0, manualesRespetados: 0, proveedores: [] };

    for (const [i, r] of resultados.entries()) {
      const nombre = proveedores[i]!.nombre;
      if (r.status === 'rejected') {
        const error = r.reason instanceof Error ? r.reason.message : String(r.reason);
        // TODO(7.1): reportar a Sentry. Por ahora queda en el log (se conserva el último valor).
        this.logger.error(`Falló la fuente ${nombre}: ${error}`);
        resultado.proveedores.push({ nombre, ok: false, valores: 0, error });
        continue;
      }
      const { guardados, manuales } = await this.guardar(r.value);
      resultado.guardados += guardados;
      resultado.manualesRespetados += manuales;
      resultado.proveedores.push({ nombre, ok: true, valores: r.value.length });
    }
    this.cachePanel = null;
    return resultado;
  }

  /** Upsert por (codigo, fecha). Un valor corregido a mano por un admin no se pisa. */
  private async guardar(
    valores: ValorIndicador[],
  ): Promise<{ guardados: number; manuales: number }> {
    let guardados = 0;
    let manuales = 0;
    for (const v of valores) {
      const clave = { codigo_fecha: { codigo: v.codigo, fecha: fechaADb(v.fecha) } };
      const existente = await this.prisma.indicador.findUnique({
        where: clave,
        select: { fuente: true },
      });
      if (existente?.fuente === FUENTE_CARGA_MANUAL) {
        manuales++;
        continue;
      }
      const datos = {
        valor: v.valor,
        fuente: v.fuente,
        urlFuente: v.urlFuente,
        obtenidoEn: new Date(),
      };
      await this.prisma.indicador.upsert({
        where: clave,
        create: { codigo: v.codigo, fecha: fechaADb(v.fecha), ...datos },
        update: datos,
      });
      guardados++;
    }
    return { guardados, manuales };
  }

  /** GET /indicadores: último valor de cada código + cálculos. Cache en memoria de 5 minutos. */
  async panel(): Promise<PanelIndicadores> {
    if (this.cachePanel && this.cachePanel.expira > Date.now()) return this.cachePanel.panel;

    // Los dos últimos valores de cada código (índice codigo + fecha desc).
    const filas = await this.prisma.$queryRaw<Indicador[]>`
      SELECT id, codigo, fecha, valor, fuente, "urlFuente", "obtenidoEn"
      FROM (
        SELECT *, row_number() OVER (PARTITION BY codigo ORDER BY fecha DESC) AS n
        FROM indicadores
      ) t
      WHERE n <= 2
    `;
    const ultimos = (codigo: CodigoIndicador) =>
      filas
        .filter((f) => f.codigo === codigo)
        .sort((a, b) => b.fecha.getTime() - a.fecha.getTime());

    const [ventaOficial] = ultimos('DOLAR_OFICIAL_VENTA');
    const dolares = DOLARES.map(({ casa, nombre, compra, venta }) => {
      const [ventaActual, ventaAnterior] = ultimos(venta);
      const [compraActual] = ultimos(compra);
      return {
        casa,
        nombre,
        compra: compraActual ? aDato(compraActual) : null,
        venta: ventaActual ? aDato(ventaActual) : null,
        variacionVenta:
          ventaActual && ventaAnterior
            ? variacionPorcentual(valor(ventaActual), valor(ventaAnterior))
            : null,
        brecha:
          casa !== 'oficial' && ventaActual && ventaOficial
            ? brecha(valor(ventaActual), valor(ventaOficial))
            : null,
      };
    });

    const [ipc, ipcAnterior] = ultimos('IPC_MENSUAL');
    let inflacion: PanelIndicadores['inflacion'] = { mensual: null, acumuladoAnio: null };
    if (ipc) {
      const periodo = periodoDe(fechaDeDb(ipc.fecha));
      const anio = Number(periodo.slice(0, 4));
      const delAnio = await this.prisma.indicador.findMany({
        where: { codigo: 'IPC_MENSUAL', fecha: { gte: fechaADb(`${anio}-01-01`), lte: ipc.fecha } },
        orderBy: { fecha: 'asc' },
        select: { valor: true },
      });
      inflacion = {
        mensual: {
          ...aDato(ipc),
          periodo,
          diferenciaPuntos: ipcAnterior ? diferenciaEnPuntos(valor(ipc), valor(ipcAnterior)) : null,
        },
        acumuladoAnio: {
          valor: inflacionAcumulada(delAnio.map(valor)),
          anio,
          hasta: periodo,
          meses: delAnio.length,
        },
      };
    }

    const panel: PanelIndicadores = { dolares, inflacion };
    this.cachePanel = { expira: Date.now() + CACHE_MS, panel };
    return panel;
  }

  /**
   * GET /indicadores/:codigo/historico, en orden de fecha. Default: hasta hoy y desde un año
   * antes (dos años para el IPC, que es mensual).
   */
  async historico(codigo: string, q: HistoricoQuery): Promise<HistoricoIndicador> {
    if (!esCodigoIndicador(codigo)) {
      throw new AppException('INDICADOR_DESCONOCIDO', `No existe el indicador "${codigo}"`, 404);
    }
    const hasta = q.hasta ?? hoy();
    const desde = q.desde ?? sumarDias(hasta, codigo === 'IPC_MENSUAL' ? -730 : -365);
    const filas = await this.prisma.indicador.findMany({
      where: { codigo, fecha: { gte: fechaADb(desde), lte: fechaADb(hasta) } },
      orderBy: { fecha: 'asc' },
      take: 2000,
      select: { fecha: true, valor: true, fuente: true },
    });
    return {
      codigo,
      desde,
      hasta,
      puntos: filas.map((f) => ({ fecha: fechaDeDb(f.fecha), valor: valor(f), fuente: f.fuente })),
    };
  }

  // --- Admin ---------------------------------------------------------------------------

  async listarAdmin(q: ListarIndicadoresAdminQuery): Promise<IndicadorAdmin[]> {
    const fecha: Prisma.DateTimeFilter = {};
    if (q.desde) fecha.gte = fechaADb(q.desde);
    if (q.hasta) fecha.lte = fechaADb(q.hasta);
    const filas = await this.prisma.indicador.findMany({
      where: {
        ...(q.codigo ? { codigo: q.codigo } : {}),
        ...(q.desde || q.hasta ? { fecha } : {}),
      },
      orderBy: [{ fecha: 'desc' }, { codigo: 'asc' }],
      take: 200,
    });
    return filas.map((f) => ({
      id: f.id,
      codigo: f.codigo as CodigoIndicador,
      fecha: fechaDeDb(f.fecha),
      valor: valor(f),
      fuente: f.fuente,
      urlFuente: f.urlFuente,
      obtenidoEn: f.obtenidoEn.toISOString(),
    }));
  }

  /**
   * Corrección manual de un admin: queda con fuente "Carga manual EFE" (la ingesta ya no la
   * pisa) y se registra en auditoría con el valor anterior.
   */
  async corregir(
    datos: CorregirIndicador,
    actorId: string,
    ip: string | undefined,
  ): Promise<IndicadorAdmin> {
    const clave = { codigo_fecha: { codigo: datos.codigo, fecha: fechaADb(datos.fecha) } };
    const anterior = await this.prisma.indicador.findUnique({ where: clave });
    const corregido = await this.prisma.$transaction(async (tx) => {
      const fila = await tx.indicador.upsert({
        where: clave,
        create: {
          codigo: datos.codigo,
          fecha: fechaADb(datos.fecha),
          valor: datos.valor,
          fuente: FUENTE_CARGA_MANUAL,
          urlFuente: null,
        },
        update: {
          valor: datos.valor,
          fuente: FUENTE_CARGA_MANUAL,
          urlFuente: null,
          obtenidoEn: new Date(),
        },
      });
      await tx.auditoria.create({
        data: {
          actorId,
          accion: 'admin.corregir_indicador',
          entidad: 'Indicador',
          entidadId: fila.id,
          ip: ip ?? null,
          datos: {
            codigo: datos.codigo,
            fecha: datos.fecha,
            valorAnterior: anterior ? valor(anterior) : null,
            fuenteAnterior: anterior?.fuente ?? null,
            valorNuevo: valor(fila),
          },
        },
      });
      return fila;
    });
    this.cachePanel = null;
    return {
      id: corregido.id,
      codigo: datos.codigo,
      fecha: datos.fecha,
      valor: valor(corregido),
      fuente: corregido.fuente,
      urlFuente: corregido.urlFuente,
      obtenidoEn: corregido.obtenidoEn.toISOString(),
    };
  }
}
