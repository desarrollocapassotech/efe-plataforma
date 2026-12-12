import { Injectable } from '@nestjs/common';
import {
  aString2Decimales,
  comparar,
  MONEDAS,
  type Moneda,
  porcentaje,
  restar,
  sumar,
  variacionPorcentual,
} from '@efe/shared/dinero';
import {
  type Fecha,
  hoy,
  type Periodo,
  periodoDe,
  periodosEntre,
  rangoDePeriodo,
  sumarPeriodos,
} from '@efe/shared/fechas';
import { ocurrenciaPendiente } from '@efe/shared/recurrencias';
import type {
  Evolucion,
  GastoPorCategoria,
  ItemPrevisto,
  Previstos,
  PuntoEvolucion,
  ResumenMensual,
  ResumenMoneda,
} from '@efe/shared/schemas';
import { Prisma } from '@prisma/client';
import { fechaADb } from '../../common/fechas';
import { PrismaService } from '../../prisma/prisma.service';
import { reglaDe } from '../recurrencias/recurrencias.service';
import { aResumida, RESUMIDA, TarjetasService } from '../tarjetas/tarjetas.service';

type Monto = Prisma.Decimal | string | null | undefined;
const s = (v: Monto) => aString2Decimales(v == null ? '0' : v.toString());
/** Monedas presentes, en el orden de MONEDAS (ARS primero). */
const ordenarMonedas = (monedas: Iterable<Moneda>) => {
  const presentes = new Set(monedas);
  return MONEDAS.filter((m) => presentes.has(m));
};

interface TotalesMes {
  ingresos: string;
  gastosMovimientos: string;
  gastosTarjeta: string;
}

const TOTALES_VACIOS: TotalesMes = { ingresos: '0', gastosMovimientos: '0', gastosTarjeta: '0' };

const CATEGORIA = { select: { id: true, nombre: true, color: true, icono: true } } as const;

/** Lo que todavía no llegó en el mes, por moneda. */
interface PorVenir {
  ingresosFijos: string;
  gastosFijos: string;
  cuotas: string;
}
const POR_VENIR_VACIO: PorVenir = { ingresosFijos: '0', gastosFijos: '0', cuotas: '0' };

/**
 * Resumen y evolución mensual. Todo se agrega en SQL (groupBy o $queryRaw con GROUP BY):
 * nunca se traen movimientos ni cuotas para sumar en memoria; acá solo se combinan los
 * grupos (pocas filas: moneda × tipo, moneda × categoría, mes × moneda).
 *
 * Índices que usan estas consultas (ya existen en el schema):
 * - movimientos (usuarioId, fecha): totales por mes y la serie de evolución.
 * - movimientos (usuarioId, categoriaId, fecha): gastos por categoría.
 * - cuotas (usuarioId, periodoResumen): cuotas del mes y de la serie.
 */
@Injectable()
export class ResumenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tarjetas: TarjetasService,
  ) {}

  /**
   * Totales del mes. Suman también lo que todavía no llegó: los fijos sin cargar y las
   * cuotas que vencen después de hoy (las cuotas ya estaban en el total; los fijos se
   * agregan). `ingresosPorVenir` / `gastosPorVenir` dicen qué parte es "por venir".
   */
  async mensual(usuarioId: string, periodoPedido?: Periodo): Promise<ResumenMensual> {
    const hoyAr = hoy();
    const periodo = periodoPedido ?? periodoDe(hoyAr);
    const anterior = sumarPeriodos(periodo, -1);

    const [actual, previo, fijos, cuotas, aportes] = await Promise.all([
      this.totalesPorMoneda(usuarioId, periodo),
      this.totalesPorMoneda(usuarioId, anterior),
      this.fijosPendientes(usuarioId, periodo),
      this.cuotasPorTarjeta(usuarioId, periodo),
      this.aportesPorMoneda(usuarioId, periodo),
    ]);
    const porCategoria = await this.gastosPorCategoria(
      usuarioId,
      periodo,
      fijos.filter((f) => f.r.tipo === 'GASTO'),
    );

    const porVenir = new Map<Moneda, PorVenir>();
    const de = (moneda: Moneda) => {
      const v = porVenir.get(moneda) ?? { ...POR_VENIR_VACIO };
      porVenir.set(moneda, v);
      return v;
    };
    for (const { r } of fijos) {
      const v = de(r.moneda);
      if (r.tipo === 'INGRESO')
        v.ingresosFijos = sumar(v.ingresosFijos, r.monto.toString()).toString();
      else v.gastosFijos = sumar(v.gastosFijos, r.monto.toString()).toString();
    }
    for (const c of cuotas) {
      if (c.vencimiento > hoyAr)
        de(c.moneda).cuotas = sumar(de(c.moneda).cuotas, c.total).toString();
    }

    const monedas: ResumenMoneda[] = ordenarMonedas([
      ...actual.keys(),
      ...fijos.map((f) => f.r.moneda),
      ...aportes.keys(),
    ]).map((moneda) => {
      const t = actual.get(moneda) ?? TOTALES_VACIOS;
      const p = previo.get(moneda) ?? TOTALES_VACIOS;
      const v = porVenir.get(moneda) ?? POR_VENIR_VACIO;
      const ingresos = sumar(t.ingresos, v.ingresosFijos);
      const gastos = sumar(t.gastosMovimientos, t.gastosTarjeta, v.gastosFijos);
      const gastosAnterior = sumar(p.gastosMovimientos, p.gastosTarjeta);
      const saldo = restar(ingresos, gastos);
      const aportado = aportes.get(moneda) ?? '0';
      return {
        moneda,
        ingresos: s(ingresos.toString()),
        gastos: s(gastos.toString()),
        ingresosPorVenir: s(v.ingresosFijos),
        gastosPorVenir: s(sumar(v.gastosFijos, v.cuotas).toString()),
        saldo: s(saldo.toString()),
        aportesObjetivos: s(aportado),
        disponible: s(restar(saldo, aportado).toString()),
        porcentajeGastado: porcentaje(gastos, ingresos),
        gastosMovimientos: s(t.gastosMovimientos),
        gastosTarjeta: s(t.gastosTarjeta),
        porCategoria: (porCategoria.get(moneda) ?? []).map((c) => ({
          ...c,
          porcentaje: porcentaje(c.total, gastos),
        })),
        comparacionMesAnterior: {
          ingresosAnterior: s(p.ingresos),
          gastosAnterior: s(gastosAnterior.toString()),
          variacionIngresos: variacionPorcentual(ingresos, p.ingresos),
          variacionGastos: variacionPorcentual(gastos, gastosAnterior),
        },
      };
    });

    return { periodo, monedas };
  }

  /** Cuotas de tarjeta del mes y fijos por venir, para listarlos junto a los movimientos. */
  async previstos(usuarioId: string, periodo: Periodo): Promise<Previstos> {
    const hoyAr = hoy();
    const [fijos, cuotas] = await Promise.all([
      this.fijosPendientes(usuarioId, periodo),
      this.prisma.cuota.findMany({
        where: { usuarioId, periodoResumen: periodo },
        include: {
          compra: {
            select: { id: true, descripcion: true, cantidadCuotas: true, categoria: CATEGORIA },
          },
          tarjeta: { select: { ...RESUMIDA, diaCierre: true, diaVencimiento: true } },
        },
      }),
    ]);
    const tarjetas = [...new Map(cuotas.map((c) => [c.tarjeta.id, c.tarjeta])).values()];
    const vencimientos = await this.tarjetas.vencimientosDel(periodo, tarjetas);

    const items: ItemPrevisto[] = [
      ...fijos.map(({ r, fecha }): ItemPrevisto => ({
        clave: `fijo-${r.id}`,
        origen: 'FIJO',
        fecha,
        porVenir: true,
        tipo: r.tipo,
        monto: s(r.monto),
        moneda: r.moneda,
        descripcion: r.descripcion,
        categoria: r.categoria,
        recurrenciaId: r.id,
        cuota: null,
      })),
      ...cuotas.map((c): ItemPrevisto => {
        const fecha = vencimientos.get(c.tarjetaId) as Fecha;
        return {
          clave: `cuota-${c.id}`,
          origen: 'CUOTA',
          fecha,
          porVenir: fecha > hoyAr,
          tipo: 'GASTO',
          monto: s(c.monto),
          moneda: c.moneda,
          descripcion: c.compra.descripcion,
          categoria: c.compra.categoria,
          recurrenciaId: null,
          cuota: {
            compraId: c.compra.id,
            tarjeta: aResumida(c.tarjeta),
            numero: c.numero,
            cantidadCuotas: c.compra.cantidadCuotas,
          },
        };
      }),
    ].sort((a, b) =>
      a.fecha !== b.fecha
        ? a.fecha < b.fecha
          ? -1
          : 1
        : a.descripcion.localeCompare(b.descripcion, 'es'),
    );
    return { periodo, items };
  }

  /**
   * Fijos (recurrencias activas) que le tocan al mes y todavía no se cargaron. Las fechas
   * salen de la regla (@efe/shared/recurrencias), no se pueden agregar en SQL: se traen las
   * recurrencias del usuario (pocas filas).
   */
  private async fijosPendientes(usuarioId: string, periodo: Periodo) {
    const hoyAr = hoy();
    if (periodo < periodoDe(hoyAr)) return [];
    const recurrencias = await this.prisma.recurrencia.findMany({
      where: { usuarioId, activa: true },
      include: { categoria: CATEGORIA },
    });
    return recurrencias.flatMap((r) => {
      const o = ocurrenciaPendiente(reglaDe(r), periodo, hoyAr, r.ultimoPeriodoGenerado);
      return o ? [{ r, fecha: o.fecha }] : [];
    });
  }

  /** Cuotas del mes agrupadas en SQL por tarjeta y moneda, con el vencimiento de cada tarjeta. */
  private async cuotasPorTarjeta(usuarioId: string, periodo: Periodo) {
    const grupos = await this.prisma.cuota.groupBy({
      by: ['tarjetaId', 'moneda'],
      where: { usuarioId, periodoResumen: periodo },
      _sum: { monto: true },
    });
    if (grupos.length === 0) return [];
    const tarjetas = await this.prisma.tarjeta.findMany({
      where: { usuarioId, id: { in: [...new Set(grupos.map((g) => g.tarjetaId))] } },
      select: { id: true, diaCierre: true, diaVencimiento: true },
    });
    const vencimientos = await this.tarjetas.vencimientosDel(periodo, tarjetas);
    return grupos.map((g) => ({
      moneda: g.moneda,
      total: s(g._sum.monto),
      vencimiento: vencimientos.get(g.tarjetaId) as Fecha,
    }));
  }

  async evolucion(usuarioId: string, meses: number, hastaPedido?: Periodo): Promise<Evolucion> {
    const hasta = hastaPedido ?? periodoDe(hoy());
    const desde = sumarPeriodos(hasta, -(meses - 1));
    const periodos = periodosEntre(desde, hasta);

    const [movimientos, cuotas] = await Promise.all([
      this.prisma.$queryRaw<
        { periodo: string; moneda: Moneda; tipo: 'INGRESO' | 'GASTO'; total: Prisma.Decimal }[]
      >`
        SELECT to_char(fecha, 'YYYY-MM') AS periodo, moneda::text AS moneda, tipo::text AS tipo,
               SUM(monto) AS total
        FROM movimientos
        WHERE "usuarioId" = ${usuarioId}
          AND fecha >= ${rangoDePeriodo(desde).desde}::date
          AND fecha <= ${rangoDePeriodo(hasta).hasta}::date
        GROUP BY 1, 2, 3
      `,
      this.prisma.$queryRaw<{ periodo: string; moneda: Moneda; total: Prisma.Decimal }[]>`
        SELECT "periodoResumen" AS periodo, moneda::text AS moneda, SUM(monto) AS total
        FROM cuotas
        WHERE "usuarioId" = ${usuarioId}
          AND "periodoResumen" >= ${desde} AND "periodoResumen" <= ${hasta}
        GROUP BY 1, 2
      `,
    ]);

    // moneda → periodo → totales
    const datos = new Map<Moneda, Map<string, TotalesMes>>();
    const celda = (moneda: Moneda, periodo: string) => {
      const porMes = datos.get(moneda) ?? new Map<string, TotalesMes>();
      datos.set(moneda, porMes);
      const t = porMes.get(periodo) ?? { ...TOTALES_VACIOS };
      porMes.set(periodo, t);
      return t;
    };
    for (const m of movimientos) {
      const t = celda(m.moneda, m.periodo);
      if (m.tipo === 'INGRESO') t.ingresos = m.total.toString();
      else t.gastosMovimientos = m.total.toString();
    }
    for (const c of cuotas) celda(c.moneda, c.periodo).gastosTarjeta = c.total.toString();

    return {
      desde,
      hasta,
      monedas: ordenarMonedas(datos.keys()).map((moneda) => ({
        moneda,
        meses: periodos.map((periodo): PuntoEvolucion => {
          const t = datos.get(moneda)?.get(periodo) ?? TOTALES_VACIOS;
          const gastos = sumar(t.gastosMovimientos, t.gastosTarjeta);
          return {
            periodo,
            ingresos: s(t.ingresos),
            gastos: s(gastos.toString()),
            gastosMovimientos: s(t.gastosMovimientos),
            gastosTarjeta: s(t.gastosTarjeta),
            saldo: s(restar(t.ingresos, gastos).toString()),
          };
        }),
      })),
    };
  }

  /**
   * Aportes a objetivos con fecha en el período, por moneda del objetivo (los retiros son
   * aportes negativos y restan; el ahorro previo no cuenta). Usa el índice aportes_objetivo (objetivoId, fecha).
   */
  private async aportesPorMoneda(usuarioId: string, periodo: Periodo) {
    const { desde, hasta } = rangoDePeriodo(periodo);
    const filas = await this.prisma.$queryRaw<{ moneda: Moneda; total: Prisma.Decimal }[]>`
      SELECT o.moneda::text AS moneda, SUM(a.monto) AS total
      FROM aportes_objetivo a
      JOIN objetivos o ON o.id = a."objetivoId"
      WHERE o."usuarioId" = ${usuarioId}
        AND a.fecha >= ${desde}::date
        AND a.fecha <= ${hasta}::date
        AND NOT a."ahorroPrevio"
      GROUP BY 1
    `;
    return new Map(filas.map((f) => [f.moneda, f.total.toString()]));
  }

  /** Ingresos, gastos en movimientos y cuotas del período, por moneda (solo monedas con datos). */
  private async totalesPorMoneda(usuarioId: string, periodo: Periodo) {
    const { desde, hasta } = rangoDePeriodo(periodo);
    const [movimientos, cuotas] = await Promise.all([
      this.prisma.movimiento.groupBy({
        by: ['moneda', 'tipo'],
        where: { usuarioId, fecha: { gte: fechaADb(desde), lte: fechaADb(hasta) } },
        _sum: { monto: true },
      }),
      this.prisma.cuota.groupBy({
        by: ['moneda'],
        where: { usuarioId, periodoResumen: periodo },
        _sum: { monto: true },
      }),
    ]);
    const totales = new Map<Moneda, TotalesMes>();
    const de = (moneda: Moneda) => {
      const t = totales.get(moneda) ?? { ...TOTALES_VACIOS };
      totales.set(moneda, t);
      return t;
    };
    for (const m of movimientos) {
      const monto = (m._sum.monto ?? '0').toString();
      if (m.tipo === 'INGRESO') de(m.moneda).ingresos = monto;
      else de(m.moneda).gastosMovimientos = monto;
    }
    for (const c of cuotas) de(c.moneda).gastosTarjeta = (c._sum.monto ?? '0').toString();
    return totales;
  }

  /**
   * Gastos del período por moneda y categoría: movimientos GASTO + cuotas (por la categoría
   * de su compra) + gastos fijos por venir.
   */
  private async gastosPorCategoria(
    usuarioId: string,
    periodo: Periodo,
    fijos: { r: { moneda: Moneda; categoriaId: string | null; monto: Prisma.Decimal } }[] = [],
  ) {
    const { desde, hasta } = rangoDePeriodo(periodo);
    const [movimientos, cuotas] = await Promise.all([
      this.prisma.movimiento.groupBy({
        by: ['moneda', 'categoriaId'],
        where: {
          usuarioId,
          tipo: 'GASTO',
          fecha: { gte: fechaADb(desde), lte: fechaADb(hasta) },
        },
        _sum: { monto: true },
      }),
      this.prisma.$queryRaw<
        { moneda: Moneda; categoriaId: string | null; total: Prisma.Decimal }[]
      >`
        SELECT cu.moneda::text AS moneda, c."categoriaId" AS "categoriaId", SUM(cu.monto) AS total
        FROM cuotas cu
        JOIN compras_tarjeta c ON c.id = cu."compraId"
        WHERE cu."usuarioId" = ${usuarioId} AND cu."periodoResumen" = ${periodo}
        GROUP BY 1, 2
      `,
    ]);

    // moneda → categoriaId → total
    const totales = new Map<Moneda, Map<string | null, string>>();
    const acumular = (moneda: Moneda, categoriaId: string | null, monto: Monto) => {
      const porCat = totales.get(moneda) ?? new Map<string | null, string>();
      totales.set(moneda, porCat);
      porCat.set(categoriaId, sumar(porCat.get(categoriaId) ?? '0', s(monto)).toString());
    };
    for (const m of movimientos) acumular(m.moneda, m.categoriaId, m._sum.monto);
    for (const c of cuotas) acumular(c.moneda, c.categoriaId, c.total);
    for (const { r } of fijos) acumular(r.moneda, r.categoriaId, r.monto);

    const ids = [...new Set([...totales.values()].flatMap((m) => [...m.keys()]))].filter(
      (id): id is string => id !== null,
    );
    const categorias = new Map(
      (
        await this.prisma.categoria.findMany({
          where: { usuarioId, id: { in: ids } },
          select: { id: true, nombre: true, color: true, icono: true },
        })
      ).map((c) => [c.id, c]),
    );

    const resultado = new Map<Moneda, Omit<GastoPorCategoria, 'porcentaje'>[]>();
    for (const [moneda, porCat] of totales) {
      const filas = [...porCat].map(([categoriaId, total]) => {
        const c = categoriaId ? categorias.get(categoriaId) : undefined;
        return {
          categoriaId,
          nombre: c?.nombre ?? 'Sin categoría',
          color: c?.color ?? null,
          icono: c?.icono ?? null,
          total: s(total),
        };
      });
      filas.sort((x, y) => comparar(y.total, x.total) || x.nombre.localeCompare(y.nombre, 'es'));
      resultado.set(moneda, filas);
    }
    return resultado;
  }
}
