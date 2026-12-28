import { Injectable, Logger } from '@nestjs/common';
import { hoy, inicioDelDia, sumarDias } from '@efe/shared/fechas';
import {
  HORARIO_MERCADO,
  INTERVALO_ACTUALIZACION_MINUTOS,
  enHorarioDeActualizacion,
  especiesDeON,
} from '@efe/shared/renta-fija';
import type {
  ActualizacionPrecios,
  ConfigPreciosAutomaticos,
  EstadoPreciosAutomaticos,
  PreciosActualizados,
} from '@efe/shared/schemas';
import { ConfigPreciosAutomaticosSchema, monedaDeCalculo } from '@efe/shared/schemas';
import { type ActualizacionPreciosON, Prisma } from '@prisma/client';
import { fechaADb } from '../../../common/fechas';
import { PrismaService } from '../../../prisma/prisma.service';
import { FuentePreciosON, fuenteNoConfigurada } from './fuente-precios';

const ID_CONFIG = 'unica';
/** Días que se guardan las corridas automáticas (las manuales quedan siempre). */
export const DIAS_HISTORIAL_AUTOMATICAS = 30;
/** Rango razonable de una ON en dólares por cada 100 VN: fuera de esto no se guarda. */
const RANGO_USD = { min: 20, max: 300 } as const;

export type ResultadoActualizacionProgramada =
  | { omitida: 'apagada' | 'fuera-de-horario' | 'sin-fuente' }
  | { omitida: null; estado: ActualizacionPrecios['estado']; actualizadas: number };

const aActualizacion = (a: ActualizacionPreciosON): ActualizacionPrecios => ({
  en: a.en.toISOString(),
  origen: a.origen,
  fuente: a.fuente,
  estado: a.estado,
  actualizadas: a.actualizadas,
  error: a.error,
});

/**
 * Actualización de los precios de las ON con una fuente automática (job `precios-ons`, cada
 * 20 min en horario de mercado) y registro de cada actualización, automática o manual, para
 * mostrar en el admin y en la web cuándo fue la última. `ahora` se puede inyectar para tests.
 */
@Injectable()
export class PreciosAutomaticosService {
  private readonly logger = new Logger(PreciosAutomaticosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fuente: FuentePreciosON,
  ) {}

  private async activa(): Promise<boolean> {
    const c = await this.prisma.configPreciosON.findUnique({ where: { id: ID_CONFIG } });
    return c?.automaticaActiva ?? false;
  }

  private ultimaOk() {
    return this.prisma.actualizacionPreciosON.findFirst({
      where: { estado: 'OK' },
      orderBy: { en: 'desc' },
    });
  }

  async estado(ahora = new Date()): Promise<EstadoPreciosAutomaticos> {
    const [activo, ultima, intento] = await Promise.all([
      this.activa(),
      this.ultimaOk(),
      this.prisma.actualizacionPreciosON.findFirst({
        where: { origen: 'AUTOMATICA' },
        orderBy: { en: 'desc' },
      }),
    ]);
    return {
      activo,
      fuenteConfigurada: this.fuente.nombre !== null,
      fuente: this.fuente.nombre,
      intervaloMinutos: INTERVALO_ACTUALIZACION_MINUTOS,
      apertura: HORARIO_MERCADO.apertura,
      cierre: HORARIO_MERCADO.cierre,
      enHorario: enHorarioDeActualizacion(ahora),
      ultimaActualizacion: ultima ? aActualizacion(ultima) : null,
      ultimoIntento: intento ? aActualizacion(intento) : null,
    };
  }

  async configurar(
    entrada: ConfigPreciosAutomaticos,
    usuarioId: string,
  ): Promise<EstadoPreciosAutomaticos> {
    const { activo } = ConfigPreciosAutomaticosSchema.parse(entrada);
    await this.prisma.configPreciosON.upsert({
      where: { id: ID_CONFIG },
      create: { id: ID_CONFIG, automaticaActiva: activo, actualizadoPor: usuarioId },
      update: { automaticaActiva: activo, actualizadoPor: usuarioId },
    });
    return this.estado();
  }

  /** Lo que ve el usuario: cuándo fue la última actualización con precios. */
  async publico(): Promise<PreciosActualizados> {
    const u = await this.ultimaOk();
    return {
      ultimaActualizacion: u
        ? { en: u.en.toISOString(), origen: u.origen, fuente: u.fuente }
        : null,
    };
  }

  /** Job: corre solo si el interruptor está prendido, en horario y con una fuente conectada. */
  async actualizarProgramado(ahora = new Date()): Promise<ResultadoActualizacionProgramada> {
    if (!(await this.activa())) return { omitida: 'apagada' };
    if (!enHorarioDeActualizacion(ahora)) return { omitida: 'fuera-de-horario' };
    if (this.fuente.nombre === null) return { omitida: 'sin-fuente' };
    const r = await this.correr(ahora, null);
    await this.prisma.actualizacionPreciosON.deleteMany({
      where: {
        origen: 'AUTOMATICA',
        en: { lt: inicioDelDia(sumarDias(hoy(undefined, ahora), -DIAS_HISTORIAL_AUTOMATICAS)) },
      },
    });
    return { omitida: null, estado: r.estado, actualizadas: r.actualizadas };
  }

  /** Botón "Actualizar ahora" del admin: usa la fuente aunque esté apagada o fuera de horario. */
  async actualizarAhora(usuarioId: string, ahora = new Date()): Promise<EstadoPreciosAutomaticos> {
    if (this.fuente.nombre === null) throw fuenteNoConfigurada();
    await this.correr(ahora, usuarioId);
    return this.estado(ahora);
  }

  private async correr(ahora: Date, usuarioId: string | null): Promise<ActualizacionPreciosON> {
    const fuente = this.fuente.nombre!;
    const registrar = (
      estado: ActualizacionPrecios['estado'],
      actualizadas: number,
      error?: string,
    ) =>
      this.prisma.actualizacionPreciosON.create({
        data: { origen: 'AUTOMATICA', fuente, estado, actualizadas, error, usuarioId, en: ahora },
      });

    let cotizaciones;
    try {
      cotizaciones = await this.fuente.obtener();
    } catch (error) {
      const mensaje = ((error as Error).message || 'Error desconocido').slice(0, 300);
      this.logger.error(`Falló la fuente de precios ${fuente}: ${mensaje}`);
      return registrar('ERROR', 0, mensaje);
    }

    const precioDe = new Map<string, string>();
    const montoDe = new Map<string, string | null>();
    for (const c of cotizaciones) {
      precioDe.set(c.especie.trim().toUpperCase(), c.precio);
      montoDe.set(c.especie.trim().toUpperCase(), c.montoOperado ?? null);
    }

    const fecha = hoy(undefined, ahora);
    const ons = await this.prisma.obligacionNegociable.findMany({
      where: { fechaVencimiento: { gte: fechaADb(fecha) }, monedaEmision: { not: 'DOLAR_LINKED' } },
      select: { id: true, ticker: true, monedaEmision: true },
    });

    const aGuardar: {
      onId: string;
      precio: string;
      montoOperado: string | null;
      montoOperadoPesos: string | null;
      moneda: 'ARS' | 'USD';
    }[] = [];
    for (const on of ons) {
      const especie = especiesDeON(on).find((e) => precioDe.has(e));
      if (!especie) continue;
      let precio: Prisma.Decimal;
      try {
        precio = new Prisma.Decimal(precioDe.get(especie)!);
      } catch {
        continue;
      }
      if (!precio.isFinite() || precio.lte(0)) continue;
      // Un precio absurdo (error de la fuente, especie en pesos) no se guarda.
      if (on.monedaEmision === 'USD' && (precio.lt(RANGO_USD.min) || precio.gt(RANGO_USD.max)))
        continue;
      aGuardar.push({
        onId: on.id,
        precio: precio.toFixed(),
        montoOperado: montoDe.get(especie) ?? null,
        // La especie en pesos de la misma ON es su ticker (YMCXO); en las de pesos, la misma.
        montoOperadoPesos: montoDe.get(on.ticker.trim().toUpperCase()) ?? null,
        moneda: monedaDeCalculo(on.monedaEmision),
      });
    }

    if (aGuardar.length === 0) return registrar('SIN_DATOS', 0);

    const dia = fechaADb(fecha);
    await this.prisma.$transaction(
      aGuardar.map((p) =>
        this.prisma.precioON.upsert({
          where: { onId_fecha_fuente: { onId: p.onId, fecha: dia, fuente } },
          create: {
            onId: p.onId,
            fecha: dia,
            precio: p.precio,
            montoOperado: p.montoOperado,
            montoOperadoPesos: p.montoOperadoPesos,
            moneda: p.moneda,
            fuente,
          },
          update: {
            precio: p.precio,
            montoOperado: p.montoOperado,
            montoOperadoPesos: p.montoOperadoPesos,
          },
        }),
      ),
    );
    return registrar('OK', aGuardar.length);
  }
}
