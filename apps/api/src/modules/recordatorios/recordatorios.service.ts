import { Injectable, Logger } from '@nestjs/common';
import { hoy, inicioDelDia, periodoDe, rangoDePeriodo, sumarDias } from '@efe/shared/fechas';
import type { Prisma } from '@prisma/client';
import { fechaADb } from '../../common/fechas';
import { EnviadorPush, type MensajePush } from '../../common/push/enviador-push';
import { PrismaService } from '../../prisma/prisma.service';
import { textos } from './textos';

/** El recordatorio de ingresos sale este día de cada mes. */
export const DIA_RECORDATORIO_INGRESOS = 5;

export interface ResultadoRecordatorio {
  usuarios: number;
  enviados: number;
  tokensBorrados: number;
}

/** Usuarios que pueden recibir push: activos y con al menos un dispositivo. */
const conDispositivo: Prisma.UsuarioWhereInput = {
  eliminadoEn: null,
  dispositivosPush: { some: {} },
};

/**
 * Recordatorios por notificación push (ARCHITECTURE §8). Las condiciones se resuelven en SQL
 * (relaciones `some`/`none`); acá solo se arma el mensaje y se envía. `ahora` se puede
 * inyectar para tests. Fechas en hora de Argentina.
 */
@Injectable()
export class RecordatoriosService {
  private readonly logger = new Logger(RecordatoriosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: EnviadorPush,
  ) {}

  /** POST /me/dispositivos: el token queda del usuario actual (si era de otro, pasa a este). */
  async registrarDispositivo(usuarioId: string, token: string): Promise<void> {
    await this.prisma.dispositivoPush.upsert({
      where: { token },
      create: { usuarioId, token },
      update: { usuarioId },
    });
  }

  /** DELETE /me/dispositivos: al cerrar sesión o desactivar. Solo borra un token propio. */
  async quitarDispositivo(usuarioId: string, token: string): Promise<void> {
    await this.prisma.dispositivoPush.deleteMany({ where: { usuarioId, token } });
  }

  /** 21 h: a quien no cargó ningún gasto hoy (ni movimiento ni compra con tarjeta). */
  async gastos(ahora = new Date()): Promise<ResultadoRecordatorio> {
    const dia = hoy(undefined, ahora);
    const cargadoHoy = { gte: inicioDelDia(dia), lt: inicioDelDia(sumarDias(dia, 1)) };
    const usuarios = await this.prisma.usuario.findMany({
      where: {
        ...conDispositivo,
        recordatorioGastos: true,
        // Los fijos que carga sola la app (recurrencias) no cuentan como cargados.
        movimientos: { none: { tipo: 'GASTO', recurrenciaId: null, creadoEn: cargadoHoy } },
        compras: { none: { creadoEn: cargadoHoy } },
      },
      select: { id: true },
    });
    return this.enviarA(
      usuarios.map((u) => u.id),
      () => textos.gastos(),
    );
  }

  /**
   * 10 h. El día 5, a quien todavía no cargó ingresos del mes. Y todos los días, el de
   * objetivos: a quien tiene objetivos activos y cargó ingresos del mes antes de hoy (sale
   * a la mañana siguiente de cargarlos), una vez por mes.
   */
  async matutinos(ahora = new Date()): Promise<{
    ingresos: ResultadoRecordatorio | null;
    objetivos: ResultadoRecordatorio;
  }> {
    const dia = hoy(undefined, ahora);
    const periodo = periodoDe(dia);
    const mes = rangoDePeriodo(periodo);
    const delMes = { gte: fechaADb(mes.desde), lte: fechaADb(mes.hasta) };

    let ingresos: ResultadoRecordatorio | null = null;
    if (Number(dia.slice(8, 10)) === DIA_RECORDATORIO_INGRESOS) {
      const sinIngresos = await this.prisma.usuario.findMany({
        where: {
          ...conDispositivo,
          recordatorioIngresos: true,
          movimientos: { none: { tipo: 'INGRESO', fecha: delMes } },
        },
        select: { id: true },
      });
      ingresos = await this.enviarA(
        sinIngresos.map((u) => u.id),
        () => textos.ingresos(periodo),
      );
    }

    const paraObjetivos = await this.prisma.usuario.findMany({
      where: {
        ...conDispositivo,
        recordatorioObjetivos: true,
        OR: [{ ultimoAvisoObjetivos: null }, { ultimoAvisoObjetivos: { not: periodo } }],
        objetivos: { some: { estado: 'ACTIVO' } },
        movimientos: {
          some: { tipo: 'INGRESO', fecha: delMes, creadoEn: { lt: inicioDelDia(dia) } },
        },
      },
      select: { id: true, _count: { select: { objetivos: { where: { estado: 'ACTIVO' } } } } },
    });
    const cantidad = new Map(paraObjetivos.map((u) => [u.id, u._count.objetivos]));
    const objetivos = await this.enviarA([...cantidad.keys()], (id) =>
      textos.objetivos(periodo, cantidad.get(id) ?? 1),
    );
    // Una vez por mes: queda marcado aunque algún dispositivo haya fallado.
    if (cantidad.size > 0) {
      await this.prisma.usuario.updateMany({
        where: { id: { in: [...cantidad.keys()] } },
        data: { ultimoAvisoObjetivos: periodo },
      });
    }
    return { ingresos, objetivos };
  }

  /** Envía a los dispositivos de cada usuario y borra los tokens vencidos. */
  private async enviarA(
    usuarioIds: string[],
    mensaje: (usuarioId: string) => MensajePush,
  ): Promise<ResultadoRecordatorio> {
    if (usuarioIds.length === 0) return { usuarios: 0, enviados: 0, tokensBorrados: 0 };
    const dispositivos = await this.prisma.dispositivoPush.findMany({
      where: { usuarioId: { in: usuarioIds } },
      select: { usuarioId: true, token: true },
    });
    const porUsuario = new Map<string, string[]>();
    for (const d of dispositivos) {
      porUsuario.set(d.usuarioId, [...(porUsuario.get(d.usuarioId) ?? []), d.token]);
    }
    let enviados = 0;
    const invalidos: string[] = [];
    for (const [usuarioId, tokens] of porUsuario) {
      try {
        const r = await this.push.enviar(tokens, mensaje(usuarioId));
        enviados += r.enviados;
        invalidos.push(...r.invalidos);
      } catch (error) {
        // Un usuario que falla no frena a los demás.
        this.logger.error(
          `Push a ${usuarioId} falló: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    if (invalidos.length > 0) {
      await this.prisma.dispositivoPush.deleteMany({ where: { token: { in: invalidos } } });
    }
    return { usuarios: porUsuario.size, enviados, tokensBorrados: invalidos.length };
  }
}
