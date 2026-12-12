import { Injectable } from '@nestjs/common';
import { aString2Decimales, esCero } from '@efe/shared/dinero';
import { hoy, periodoDe, rangoDePeriodo } from '@efe/shared/fechas';
import { calcularAvance, inicioRitmo } from '@efe/shared/objetivos';
import type {
  ActualizarAporte,
  ActualizarObjetivo,
  Aporte,
  CrearAporte,
  CrearObjetivo,
  Objetivo,
  ObjetivoDetalle,
} from '@efe/shared/schemas';
import type { AporteObjetivo, Objetivo as ObjetivoDb } from '@prisma/client';
import { conflicto, noEncontrado, noProcesable } from '../../common/errors/errores';
import { fechaADb, fechaDeDb } from '../../common/fechas';
import { PrismaService } from '../../prisma/prisma.service';

const dec = (v: { toString(): string } | null | undefined) =>
  aString2Decimales(v ? v.toString() : '0');

function aAporte(a: AporteObjetivo): Aporte {
  return {
    id: a.id,
    monto: dec(a.monto),
    fecha: fechaDeDb(a.fecha),
    nota: a.nota,
    ahorroPrevio: a.ahorroPrevio,
    creadoEn: a.creadoEn.toISOString(),
  };
}

@Injectable()
export class ObjetivosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Activos primero (los más nuevos arriba), después cumplidos y archivados. */
  async listar(usuarioId: string): Promise<Objetivo[]> {
    const objetivos = await this.prisma.objetivo.findMany({
      where: { usuarioId },
      orderBy: [{ estado: 'asc' }, { creadoEn: 'desc' }],
    });
    return this.conAvance(objetivos);
  }

  async obtener(usuarioId: string, id: string): Promise<ObjetivoDetalle> {
    const objetivo = await this.obtenerPropio(usuarioId, id);
    const [[conAvance], aportes] = await Promise.all([
      this.conAvance([objetivo]),
      this.prisma.aporteObjetivo.findMany({
        where: { objetivoId: id },
        orderBy: [{ fecha: 'desc' }, { creadoEn: 'desc' }],
      }),
    ]);
    return { ...conAvance!, aportes: aportes.map(aAporte) };
  }

  async crear(usuarioId: string, datos: CrearObjetivo): Promise<Objetivo> {
    const objetivo = await this.prisma.objetivo.create({
      data: {
        usuarioId,
        nombre: datos.nombre,
        icono: datos.icono ?? null,
        montoObjetivo: datos.montoObjetivo ?? null,
        moneda: datos.moneda ?? 'ARS',
        fechaObjetivo: datos.fechaObjetivo ? fechaADb(datos.fechaObjetivo) : null,
        aporteMensualPlaneado: datos.aporteMensualPlaneado ?? null,
        porcentajeIngresos: datos.porcentajeIngresos ?? null,
        ubicacion: datos.ubicacion ?? null,
        // Lo que ya tenía ahorrado: un aporte de hoy marcado como ahorro previo, en la misma
        // escritura (si falla, no queda el objetivo a medias).
        ...(datos.ahorroInicial && !esCero(datos.ahorroInicial)
          ? {
              aportes: {
                create: { monto: datos.ahorroInicial, fecha: fechaADb(hoy()), ahorroPrevio: true },
              },
            }
          : {}),
      },
    });
    const [conAvance] = await this.conAvance([objetivo]);
    return conAvance!;
  }

  async actualizar(usuarioId: string, id: string, datos: ActualizarObjetivo): Promise<Objetivo> {
    const actual = await this.obtenerPropio(usuarioId, id);
    if (datos.moneda && datos.moneda !== actual.moneda) {
      const aportes = await this.prisma.aporteObjetivo.count({ where: { objetivoId: id } });
      if (aportes > 0) {
        throw conflicto(
          'OBJETIVO_MONEDA_BLOQUEADA',
          'No se puede cambiar la moneda de un objetivo que ya tiene aportes',
        );
      }
    }
    // Sin meta no puede haber fecha (no hay a dónde llegar): se valida el resultado.
    const montoFinal =
      datos.montoObjetivo !== undefined ? datos.montoObjetivo : actual.montoObjetivo;
    const fechaFinal =
      datos.fechaObjetivo !== undefined ? datos.fechaObjetivo : actual.fechaObjetivo;
    if (fechaFinal && montoFinal === null) {
      throw noProcesable(
        'OBJETIVO_FECHA_SIN_META',
        'Para poner una fecha, el objetivo necesita un monto a juntar',
      );
    }
    // Se puede dar por terminado (CUMPLIDO) en cualquier momento, aunque no haya llegado
    // a la meta o no tenga meta (12/12/2026, pedido de Elías).
    const objetivo = await this.prisma.objetivo.update({
      where: { id },
      data: {
        ...(datos.nombre !== undefined ? { nombre: datos.nombre } : {}),
        ...(datos.icono !== undefined ? { icono: datos.icono } : {}),
        ...(datos.montoObjetivo !== undefined ? { montoObjetivo: datos.montoObjetivo } : {}),
        ...(datos.moneda !== undefined ? { moneda: datos.moneda } : {}),
        ...(datos.fechaObjetivo !== undefined
          ? { fechaObjetivo: datos.fechaObjetivo ? fechaADb(datos.fechaObjetivo) : null }
          : {}),
        ...(datos.aporteMensualPlaneado !== undefined
          ? { aporteMensualPlaneado: datos.aporteMensualPlaneado }
          : {}),
        ...(datos.porcentajeIngresos !== undefined
          ? { porcentajeIngresos: datos.porcentajeIngresos }
          : {}),
        ...(datos.ubicacion !== undefined ? { ubicacion: datos.ubicacion } : {}),
        ...(datos.estado !== undefined ? { estado: datos.estado } : {}),
      },
    });
    const [conAvance] = await this.conAvance([objetivo]);
    return conAvance!;
  }

  async borrar(usuarioId: string, id: string): Promise<void> {
    await this.obtenerPropio(usuarioId, id);
    await this.prisma.objetivo.delete({ where: { id } }); // Los aportes se van en cascada.
  }

  async aportar(usuarioId: string, id: string, datos: CrearAporte): Promise<Aporte> {
    const objetivo = await this.obtenerPropio(usuarioId, id);
    if (objetivo.estado === 'ARCHIVADO') {
      throw noProcesable('OBJETIVO_ARCHIVADO', 'El objetivo está archivado');
    }
    const aporte = await this.prisma.aporteObjetivo.create({
      data: {
        objetivoId: id,
        monto: datos.monto,
        fecha: fechaADb(datos.fecha),
        nota: datos.nota ?? null,
        ahorroPrevio: datos.ahorroPrevio ?? false,
      },
    });
    return aAporte(aporte);
  }

  async actualizarAporte(
    usuarioId: string,
    id: string,
    aporteId: string,
    datos: ActualizarAporte,
  ): Promise<Aporte> {
    await this.obtenerPropio(usuarioId, id);
    const { count } = await this.prisma.aporteObjetivo.updateMany({
      where: { id: aporteId, objetivoId: id },
      data: { ahorroPrevio: datos.ahorroPrevio },
    });
    if (count === 0) throw noEncontrado('No encontramos el aporte');
    return aAporte(await this.prisma.aporteObjetivo.findUniqueOrThrow({ where: { id: aporteId } }));
  }

  async borrarAporte(usuarioId: string, id: string, aporteId: string): Promise<void> {
    await this.obtenerPropio(usuarioId, id);
    const { count } = await this.prisma.aporteObjetivo.deleteMany({
      where: { id: aporteId, objetivoId: id },
    });
    if (count === 0) throw noEncontrado('No encontramos el aporte');
  }

  private async obtenerPropio(usuarioId: string, id: string): Promise<ObjetivoDb> {
    const objetivo = await this.prisma.objetivo.findFirst({ where: { id, usuarioId } });
    if (!objetivo) throw noEncontrado('No encontramos el objetivo');
    return objetivo;
  }

  /**
   * Agrega el avance a cada objetivo con tres agregados en SQL (total de aportes, lo aportado
   * en los últimos meses y lo del mes actual, por objetivo); el cálculo es el de @efe/shared.
   */
  private async conAvance(objetivos: ObjetivoDb[]): Promise<Objetivo[]> {
    if (objetivos.length === 0) return [];
    const ids = objetivos.map((o) => o.id);
    const hoyAr = hoy();
    const mes = rangoDePeriodo(periodoDe(hoyAr));
    const [totales, recientes, delMes] = await Promise.all([
      this.prisma.aporteObjetivo.groupBy({
        by: ['objetivoId'],
        where: { objetivoId: { in: ids } },
        _sum: { monto: true },
      }),
      this.prisma.aporteObjetivo.groupBy({
        by: ['objetivoId'],
        where: {
          objetivoId: { in: ids },
          fecha: { gte: fechaADb(inicioRitmo(hoyAr)), lte: fechaADb(hoyAr) },
          // El ahorro previo no es ritmo de ahorro: inflaría la estimación de fecha.
          ahorroPrevio: false,
        },
        _sum: { monto: true },
      }),
      this.prisma.aporteObjetivo.groupBy({
        by: ['objetivoId'],
        where: {
          objetivoId: { in: ids },
          fecha: { gte: fechaADb(mes.desde), lte: fechaADb(mes.hasta) },
          ahorroPrevio: false,
        },
        _sum: { monto: true },
      }),
    ]);
    return objetivos.map((o) => {
      const fechaObjetivo = o.fechaObjetivo ? fechaDeDb(o.fechaObjetivo) : null;
      const aporteMensualPlaneado = o.aporteMensualPlaneado ? dec(o.aporteMensualPlaneado) : null;
      return {
        id: o.id,
        nombre: o.nombre,
        icono: o.icono,
        montoObjetivo: o.montoObjetivo ? dec(o.montoObjetivo) : null,
        moneda: o.moneda,
        fechaObjetivo,
        aporteMensualPlaneado,
        porcentajeIngresos: o.porcentajeIngresos ? dec(o.porcentajeIngresos) : null,
        ubicacion: o.ubicacion,
        estado: o.estado,
        creadoEn: o.creadoEn.toISOString(),
        avance: calcularAvance({
          montoObjetivo: o.montoObjetivo ? dec(o.montoObjetivo) : null,
          acumulado: dec(totales.find((t) => t.objetivoId === o.id)?._sum.monto),
          aportadoUltimosMeses: dec(recientes.find((t) => t.objetivoId === o.id)?._sum.monto),
          fechaObjetivo,
          aporteMensualPlaneado,
          hoy: hoyAr,
        }),
        aportadoEsteMes: dec(delMes.find((t) => t.objetivoId === o.id)?._sum.monto),
      };
    });
  }
}
