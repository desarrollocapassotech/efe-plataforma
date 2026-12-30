import { HttpStatus, Injectable } from '@nestjs/common';
import { hoy } from '@efe/shared/fechas';
import {
  analizarON,
  calendarioCobros,
  fechaLiquidacion,
  mesesDePago,
} from '@efe/shared/renta-fija';
import type {
  AnalisisONApi,
  CalendarioONs,
  CargarPrecioON,
  CargarPreciosON,
  Emisor,
  EmisorAdmin,
  FlujoON,
  GuardarEmisor,
  GuardarON,
  ONAdmin,
  ONDetalle,
  ONResumida,
  PrecioON,
  ResultadoCargaPrecios,
  CampoRevisarON,
} from '@efe/shared/schemas';
import {
  CAMPOS_REVISAR_ON,
  CargarPrecioONSchema,
  CargarPreciosONSchema,
  GuardarEmisorSchema,
  GuardarONSchema,
  monedaDeCalculo,
} from '@efe/shared/schemas';
import type { Prisma } from '@prisma/client';
import { AppException } from '../../common/errors/app.exception';
import { fechaADb, fechaDeDb } from '../../common/fechas';
import { decimalAString } from '../../common/money/serializar-decimales';
import { PrismaService } from '../../prisma/prisma.service';

/** Fuente de los precios que carga Flor en el admin. La automática guarda el nombre de la suya. */
export const FUENTE_CARGA_MANUAL = 'Carga manual EFE';

const onNoEncontrada = () =>
  new AppException('ON_NO_ENCONTRADA', 'Obligación negociable no encontrada', HttpStatus.NOT_FOUND);
const emisorNoEncontrado = () =>
  new AppException('EMISOR_NO_ENCONTRADO', 'Emisor no encontrado', HttpStatus.NOT_FOUND);

const incluirON = {
  emisor: true,
  flujos: { orderBy: { fecha: 'asc' } },
  precios: { orderBy: [{ fecha: 'desc' }, { actualizadoEn: 'desc' }], take: 30 },
} satisfies Prisma.ObligacionNegociableInclude;

type ONDb = Prisma.ObligacionNegociableGetPayload<{ include: typeof incluirON }>;
type EmisorDb = ONDb['emisor'];

const aEmisor = (e: EmisorDb): Emisor => ({
  id: e.id,
  nombre: e.nombre,
  sector: e.sector,
  clasificacion: e.clasificacion,
  criterio: e.criterio,
  clasificadoEn: e.clasificadoEn ? fechaDeDb(e.clasificadoEn) : null,
});

const aFlujo = (f: ONDb['flujos'][number]): FlujoON => ({
  fecha: fechaDeDb(f.fecha),
  interes: decimalAString(f.interes),
  amortizacion: decimalAString(f.amortizacion),
});

const aPrecio = (p: ONDb['precios'][number]): PrecioON => ({
  precio: decimalAString(p.precio),
  montoOperado: p.montoOperado === null ? null : decimalAString(p.montoOperado),
  montoOperadoPesos: p.montoOperadoPesos === null ? null : decimalAString(p.montoOperadoPesos),
  moneda: p.moneda,
  fecha: fechaDeDb(p.fecha),
  fuente: p.fuente,
  actualizadoEn: p.actualizadoEn.toISOString(),
});

function base(o: ONDb) {
  const ultimo = o.precios[0];
  return {
    ticker: o.ticker,
    nombre: o.nombre,
    monedaEmision: o.monedaEmision,
    ley: o.ley,
    monedaPago: o.monedaPago,
    fechaEmision: o.fechaEmision ? fechaDeDb(o.fechaEmision) : null,
    fechaVencimiento: fechaDeDb(o.fechaVencimiento),
    tasaAnual: decimalAString(o.tasaAnual),
    tipoTasa: o.tipoTasa,
    descripcionTasa: o.descripcionTasa,
    frecuencia: o.frecuencia,
    amortizacion: o.amortizacion,
    calificacion: o.calificacion,
    calificadora: o.calificadora,
    laminaMinima: o.laminaMinima ? decimalAString(o.laminaMinima) : null,
    enMonitor: o.enMonitor,
    enCurvaPrincipal: o.enCurvaPrincipal,
    precio: ultimo ? aPrecio(ultimo) : null,
  };
}

/** Análisis a la fecha (la de liquidación de una compra de hoy) con el último precio cargado. */
export function analisisDe(o: ONDb, fecha: string): AnalisisONApi {
  const ultimo = o.precios[0];
  const a = analizarON({
    flujos: o.flujos.map(aFlujo),
    fechaEmision: o.fechaEmision ? fechaDeDb(o.fechaEmision) : null,
    frecuencia: o.frecuencia,
    fecha,
    precio: ultimo ? decimalAString(ultimo.precio) : null,
  });
  return { fecha, ...a };
}

const aAdmin = (o: ONDb): ONAdmin => ({
  ...base(o),
  id: o.id,
  emisor: aEmisor(o.emisor),
  notas: o.notas,
  publicada: o.publicada,
  revisar: o.revisar,
  camposRevisar: o.camposRevisar.filter((c): c is CampoRevisarON =>
    (CAMPOS_REVISAR_ON as readonly string[]).includes(c),
  ),
  origenDatos: o.origenDatos,
  motivoRevision: o.motivoRevision,
  flujos: o.flujos.map(aFlujo),
  precios: o.precios.map(aPrecio),
  actualizadoEn: o.actualizadoEn.toISOString(),
});

function datosON(d: ReturnType<typeof GuardarONSchema.parse>) {
  return {
    ticker: d.ticker,
    nombre: d.nombre,
    emisorId: d.emisorId,
    monedaEmision: d.monedaEmision,
    ley: d.ley,
    monedaPago: d.monedaPago,
    fechaEmision: d.fechaEmision ? fechaADb(d.fechaEmision) : null,
    fechaVencimiento: fechaADb(d.fechaVencimiento),
    tasaAnual: d.tasaAnual,
    tipoTasa: d.tipoTasa,
    descripcionTasa: d.descripcionTasa,
    frecuencia: d.frecuencia,
    amortizacion: d.amortizacion,
    calificacion: d.calificacion,
    calificadora: d.calificadora,
    laminaMinima: d.laminaMinima,
    notas: d.notas,
    publicada: d.publicada,
    enMonitor: d.enMonitor,
    enCurvaPrincipal: d.enCurvaPrincipal,
    revisar: d.revisar,
    camposRevisar: d.camposRevisar,
    origenDatos: d.origenDatos,
    motivoRevision: d.motivoRevision,
  };
}

const flujosACrear = (flujos: FlujoON[]) =>
  flujos.map((f) => ({
    fecha: fechaADb(f.fecha),
    interes: f.interes,
    amortizacion: f.amortizacion,
  }));

function esCodigo(e: unknown, codigo: string): boolean {
  return typeof e === 'object' && e !== null && 'code' in e && e.code === codigo;
}

@Injectable()
export class ObligacionesService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Emisores (admin) ------------------------------------------------------------------

  async listarEmisores(): Promise<EmisorAdmin[]> {
    const filas = await this.prisma.emisor.findMany({
      orderBy: { nombre: 'asc' },
      include: { _count: { select: { ons: true } } },
    });
    return filas.map((e) => ({ ...aEmisor(e), cantidadOns: e._count.ons }));
  }

  async crearEmisor(entrada: GuardarEmisor): Promise<EmisorAdmin> {
    const d = GuardarEmisorSchema.parse(entrada);
    const e = await this.prisma.emisor.create({
      data: { ...d, clasificadoEn: d.clasificadoEn ? fechaADb(d.clasificadoEn) : null },
    });
    return { ...aEmisor(e), cantidadOns: 0 };
  }

  async editarEmisor(id: string, entrada: GuardarEmisor): Promise<EmisorAdmin> {
    const d = GuardarEmisorSchema.parse(entrada);
    try {
      const e = await this.prisma.emisor.update({
        where: { id },
        data: { ...d, clasificadoEn: d.clasificadoEn ? fechaADb(d.clasificadoEn) : null },
        include: { _count: { select: { ons: true } } },
      });
      return { ...aEmisor(e), cantidadOns: e._count.ons };
    } catch (e) {
      throw esCodigo(e, 'P2025') ? emisorNoEncontrado() : e;
    }
  }

  async eliminarEmisor(id: string): Promise<void> {
    const cantidad = await this.prisma.obligacionNegociable.count({ where: { emisorId: id } });
    if (cantidad > 0) {
      throw new AppException(
        'EMISOR_CON_ONS',
        'El emisor tiene obligaciones negociables cargadas. Borralas o pasalas a otro emisor primero.',
        HttpStatus.CONFLICT,
      );
    }
    const r = await this.prisma.emisor.deleteMany({ where: { id } });
    if (r.count === 0) throw emisorNoEncontrado();
  }

  // --- ON (admin) ------------------------------------------------------------------------

  async listarAdmin(): Promise<ONAdmin[]> {
    const filas = await this.prisma.obligacionNegociable.findMany({
      include: incluirON,
      orderBy: [{ fechaVencimiento: 'asc' }, { ticker: 'asc' }],
      take: 1000,
    });
    return filas.map(aAdmin);
  }

  async obtenerAdmin(id: string): Promise<ONAdmin> {
    const o = await this.prisma.obligacionNegociable.findUnique({
      where: { id },
      include: incluirON,
    });
    if (!o) throw onNoEncontrada();
    return aAdmin(o);
  }

  private async validarEmisor(emisorId: string): Promise<void> {
    const existe = await this.prisma.emisor.count({ where: { id: emisorId } });
    if (!existe) throw emisorNoEncontrado();
  }

  async crear(entrada: GuardarON): Promise<ONAdmin> {
    const d = GuardarONSchema.parse(entrada);
    await this.validarEmisor(d.emisorId);
    const o = await this.prisma.obligacionNegociable.create({
      data: { ...datosON(d), flujos: { create: flujosACrear(d.flujos) } },
      include: incluirON,
    });
    return aAdmin(o);
  }

  /** Reemplaza la ficha y el cronograma completo. Los precios quedan. */
  async editar(id: string, entrada: GuardarON): Promise<ONAdmin> {
    const d = GuardarONSchema.parse(entrada);
    await this.validarEmisor(d.emisorId);
    const o = await this.prisma.$transaction(async (tx) => {
      const existe = await tx.obligacionNegociable.count({ where: { id } });
      if (!existe) throw onNoEncontrada();
      await tx.flujoON.deleteMany({ where: { onId: id } });
      return tx.obligacionNegociable.update({
        where: { id },
        data: { ...datosON(d), flujos: { create: flujosACrear(d.flujos) } },
        include: incluirON,
      });
    });
    return aAdmin(o);
  }

  async eliminar(id: string): Promise<void> {
    const r = await this.prisma.obligacionNegociable.deleteMany({ where: { id } });
    if (r.count === 0) throw onNoEncontrada();
  }

  /** Guarda el precio del día (si ya había uno cargado a mano ese día, lo reemplaza). */
  /** Deja registrada una carga manual: es la "última actualización" que ven admin y web. */
  private registrarManual(actualizadas: number, usuarioId: string | null) {
    return this.prisma.actualizacionPreciosON.create({
      data: {
        origen: 'MANUAL',
        fuente: FUENTE_CARGA_MANUAL,
        estado: 'OK',
        actualizadas,
        usuarioId,
      },
    });
  }

  async cargarPrecio(
    id: string,
    entrada: CargarPrecioON,
    usuarioId: string | null = null,
  ): Promise<ONAdmin> {
    const d = CargarPrecioONSchema.parse(entrada);
    const o = await this.prisma.obligacionNegociable.findUnique({
      where: { id },
      select: { monedaEmision: true },
    });
    if (!o) throw onNoEncontrada();
    const fecha = fechaADb(d.fecha);
    await this.prisma.precioON.upsert({
      where: { onId_fecha_fuente: { onId: id, fecha, fuente: FUENTE_CARGA_MANUAL } },
      create: {
        onId: id,
        fecha,
        precio: d.precio,
        moneda: monedaDeCalculo(o.monedaEmision),
        fuente: FUENTE_CARGA_MANUAL,
      },
      update: { precio: d.precio },
    });
    await this.registrarManual(1, usuarioId);
    return this.obtenerAdmin(id);
  }

  /** Precios de varias ON para una fecha (tabla pegada en el admin). Todos o ninguno. */
  async cargarPrecios(
    entrada: CargarPreciosON,
    usuarioId: string | null = null,
  ): Promise<ResultadoCargaPrecios> {
    const d = CargarPreciosONSchema.parse(entrada);
    const ids = d.precios.map((p) => p.onId);
    const ons = await this.prisma.obligacionNegociable.findMany({
      where: { id: { in: ids } },
      select: { id: true, monedaEmision: true },
    });
    if (ons.length !== ids.length) throw onNoEncontrada();
    const moneda = new Map(ons.map((o) => [o.id, monedaDeCalculo(o.monedaEmision)]));
    const fecha = fechaADb(d.fecha);
    await this.prisma.$transaction(
      d.precios.map((p) =>
        this.prisma.precioON.upsert({
          where: { onId_fecha_fuente: { onId: p.onId, fecha, fuente: FUENTE_CARGA_MANUAL } },
          create: {
            onId: p.onId,
            fecha,
            precio: p.precio,
            montoOperado: p.montoOperado ?? null,
            montoOperadoPesos: p.montoOperadoPesos ?? null,
            moneda: moneda.get(p.onId)!,
            fuente: FUENTE_CARGA_MANUAL,
          },
          // Sin monto en la tabla pegada, queda el que ya había.
          update: {
            precio: p.precio,
            ...(p.montoOperado !== undefined ? { montoOperado: p.montoOperado } : {}),
            ...(p.montoOperadoPesos !== undefined
              ? { montoOperadoPesos: p.montoOperadoPesos }
              : {}),
          },
        }),
      ),
    );
    await this.registrarManual(d.precios.length, usuarioId);
    return { actualizadas: d.precios.length };
  }

  /** Borra el precio de ese día, el manual y el automático. */
  async eliminarPrecio(id: string, fecha: string): Promise<ONAdmin> {
    await this.prisma.precioON.deleteMany({ where: { onId: id, fecha: fechaADb(fecha) } });
    return this.obtenerAdmin(id);
  }

  // --- Usuarios --------------------------------------------------------------------------

  /** Publicadas y sin vencer, de la que vence antes a la que vence después. */
  async listar(): Promise<ONResumida[]> {
    const fecha = hoy();
    const filas = await this.prisma.obligacionNegociable.findMany({
      where: { publicada: true, fechaVencimiento: { gt: fechaADb(fecha) } },
      include: { ...incluirON, precios: { ...incluirON.precios, take: 1 } },
      orderBy: [{ fechaVencimiento: 'asc' }, { ticker: 'asc' }],
      take: 500,
    });
    return filas.map((o) => ({
      ...base(o),
      emisor: {
        nombre: o.emisor.nombre,
        clasificacion: o.emisor.clasificacion,
        sector: o.emisor.sector,
      },
      analisis: analisisDe(o, fechaLiquidacion(fecha)),
      mesesPago: mesesDePago(o.flujos.map(aFlujo), fecha),
    }));
  }

  /**
   * Calendario de cobros de los próximos 12 meses de las ON publicadas (o solo las del
   * monitor), por cada 100 VN original.
   */
  async calendario(soloMonitor: boolean): Promise<CalendarioONs> {
    const desde = hoy();
    const filas = await this.prisma.obligacionNegociable.findMany({
      where: {
        publicada: true,
        fechaVencimiento: { gt: fechaADb(desde) },
        ...(soloMonitor ? { enMonitor: true } : {}),
      },
      select: {
        ticker: true,
        monedaPago: true,
        emisor: { select: { nombre: true } },
        flujos: { where: { fecha: { gt: fechaADb(desde) } }, orderBy: { fecha: 'asc' } },
      },
      orderBy: { ticker: 'asc' },
      take: 500,
    });
    const datos = new Map(filas.map((o) => [o.ticker, o]));
    const meses = calendarioCobros(
      filas.map((o) => ({ ticker: o.ticker, flujos: o.flujos.map(aFlujo) })),
      desde,
    );
    return {
      desde,
      meses: meses.map((m) => ({
        mes: m.mes,
        pagos: m.pagos.map((p) => {
          const o = datos.get(p.ticker)!;
          return { ...p, emisor: o.emisor.nombre, monedaPago: o.monedaPago };
        }),
      })),
    };
  }

  async obtener(ticker: string): Promise<ONDetalle> {
    const o = await this.prisma.obligacionNegociable.findUnique({
      where: { ticker: ticker.toUpperCase() },
      include: { ...incluirON, precios: { ...incluirON.precios, take: 1 } },
    });
    if (!o?.publicada) throw onNoEncontrada();
    const { id: _id, ...emisor } = aEmisor(o.emisor);
    return {
      ...base(o),
      emisor,
      notas: o.notas,
      flujos: o.flujos.map(aFlujo),
      analisis: analisisDe(o, fechaLiquidacion(hoy())),
    };
  }
}
