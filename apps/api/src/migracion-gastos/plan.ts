/**
 * Migración única de la app vieja `gastos` (Firestore `mis-gastos-mes`) a la plataforma
 * (PLAN Fase 9). Acá solo la parte pura: de los documentos viejos a un plan de lo que se
 * crea, con su reporte. La lectura de Firestore y la escritura en Postgres están en
 * `scripts/migracion-gastos.ts`.
 *
 * Decisiones de Elías (08/12/2026):
 * - Todo va a UNA sola cuenta (la principal en pesos). Las transferencias entre cuentas de la
 *   app vieja (un gasto "Transferencia a X" + un ingreso "Transferencia de X") se descartan:
 *   se compensan entre sí y no son gasto ni ingreso.
 * - Las cuotas ("Compra (Cuota 2/6)") se agrupan en compras de una tarjeta "Tarjeta migrada".
 *   Si un grupo no está completo y prolijo (cuotas 1..N, una por mes), se migran como gastos
 *   sueltos y se listan en el reporte.
 *
 * Montos: los viejos son number (float): se redondean a 2 decimales. Las cuotas mantienen el
 * mes de la app vieja como período del resumen, para que los totales por mes coincidan.
 */
import { aString2Decimales, esCero, sumar } from '@efe/shared/dinero';

// ─── Modelo viejo (verificado en ../../gastos/src/hooks/useExpenseStore.tsx) ──────────

export interface GastoViejo {
  id: string;
  amount: number;
  /** Nombre de la categoría (la app vieja guarda el nombre, no el id). */
  category: string;
  description: string;
  date: string;
  projectId?: string;
  installments?: { total: number; current: number; originalAmount: number };
}

export interface IngresoViejo {
  id: string;
  amount: number;
  description: string;
  date: string;
  projectId?: string;
}

export interface CategoriaVieja {
  id: string;
  name: string;
  color: string;
  icon: string;
}

// ─── Plan ────────────────────────────────────────────────────────────────────────────

export interface MovimientoPlan {
  origenId: string;
  tipo: 'GASTO' | 'INGRESO';
  monto: string;
  fecha: string;
  descripcion: string | null;
  /** Nombre de la categoría vieja (solo gastos); null = sin categoría. */
  categoria: string | null;
}

export interface CuotaPlan {
  origenId: string;
  numero: number;
  monto: string;
  /** YYYY-MM: el mes en que la app vieja contaba la cuota. */
  periodo: string;
}

export interface CompraPlan {
  descripcion: string;
  categoria: string | null;
  /** Fecha de la primera cuota (la de la compra en la app vieja). */
  fecha: string;
  montoTotal: string;
  cuotas: CuotaPlan[];
}

export interface PlanMigracion {
  movimientos: MovimientoPlan[];
  compras: CompraPlan[];
  /** Pares gasto/ingreso de transferencias entre cuentas, que no se migran. */
  transferenciasDescartadas: { gastoId: string; ingresoId: string; fecha: string; monto: string }[];
  /** Cuotas que no se pudieron agrupar con certeza: van como gastos sueltos. */
  cuotasSueltas: { descripcion: string; motivo: string; cantidad: number }[];
  /** Transferencias sin su par: se migran como movimientos comunes. */
  transferenciasSinPar: string[];
  /** Documentos que no se migran (monto 0 o negativo, fecha inválida). */
  descartados: { id: string; motivo: string }[];
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const SUFIJO_CUOTA = /\s*\(Cuota \d+\/\d+\)\s*$/i;

/** "Heladera (Cuota 2/6)" → "Heladera". */
export const nombreBase = (descripcion: string) => descripcion.replace(SUFIJO_CUOTA, '').trim();

const periodoDe = (fecha: string) => fecha.slice(0, 7);

/** Meses entre dos períodos YYYY-MM (b − a). */
function mesesEntre(a: string, b: string): number {
  const [ya, ma] = a.split('-').map(Number) as [number, number];
  const [yb, mb] = b.split('-').map(Number) as [number, number];
  return (yb - ya) * 12 + (mb - ma);
}

function sumarMeses(periodo: string, n: number): string {
  const [y, m] = periodo.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

const esTransferenciaGasto = (g: GastoViejo) =>
  g.category.trim().toLowerCase() === 'transferencias' &&
  g.description.trim().toLowerCase().startsWith('transferencia a');
const esTransferenciaIngreso = (i: IngresoViejo) =>
  i.description.trim().toLowerCase().startsWith('transferencia de');
/** "Transferencia a Ahorro: viaje" → "viaje" (lo que se escribió al transferir). */
const detalleTransferencia = (descripcion: string) =>
  descripcion.includes(':') ? descripcion.slice(descripcion.indexOf(':') + 1).trim() : '';

/** Normaliza un documento viejo: fecha YYYY-MM-DD y monto positivo a 2 decimales. */
function normalizar(
  doc: { id: string; amount: number; date: string },
  descartados: PlanMigracion['descartados'],
): { fecha: string; monto: string } | null {
  const fecha = String(doc.date ?? '').slice(0, 10);
  if (!FECHA.test(fecha)) {
    descartados.push({ id: doc.id, motivo: `fecha inválida (${String(doc.date)})` });
    return null;
  }
  if (typeof doc.amount !== 'number' || !Number.isFinite(doc.amount)) {
    descartados.push({ id: doc.id, motivo: 'monto inválido' });
    return null;
  }
  const monto = aString2Decimales(doc.amount);
  if (esCero(monto) || monto.startsWith('-')) {
    descartados.push({ id: doc.id, motivo: `monto ${monto}` });
    return null;
  }
  return { fecha, monto };
}

export function planificar(gastos: GastoViejo[], ingresos: IngresoViejo[]): PlanMigracion {
  const plan: PlanMigracion = {
    movimientos: [],
    compras: [],
    transferenciasDescartadas: [],
    cuotasSueltas: [],
    transferenciasSinPar: [],
    descartados: [],
  };

  const gastosOk = gastos.flatMap((g) => {
    const n = normalizar(g, plan.descartados);
    return n ? [{ g, ...n }] : [];
  });
  const ingresosOk = ingresos.flatMap((i) => {
    const n = normalizar(i, plan.descartados);
    return n ? [{ i, ...n }] : [];
  });

  // 1. Transferencias: par gasto "Transferencia a X: d" + ingreso "Transferencia de Y: d",
  //    misma fecha y monto. Se descartan los dos.
  const ingresosUsados = new Set<string>();
  const gastosUsados = new Set<string>();
  for (const x of gastosOk.filter(({ g }) => esTransferenciaGasto(g))) {
    const par = ingresosOk.find(
      ({ i, fecha, monto }) =>
        !ingresosUsados.has(i.id) &&
        esTransferenciaIngreso(i) &&
        fecha === x.fecha &&
        monto === x.monto &&
        detalleTransferencia(i.description) === detalleTransferencia(x.g.description),
    );
    if (par) {
      ingresosUsados.add(par.i.id);
      gastosUsados.add(x.g.id);
      plan.transferenciasDescartadas.push({
        gastoId: x.g.id,
        ingresoId: par.i.id,
        fecha: x.fecha,
        monto: x.monto,
      });
    } else {
      plan.transferenciasSinPar.push(`Gasto ${x.fecha} ${x.monto}: ${x.g.description}`);
    }
  }
  for (const { i, fecha, monto } of ingresosOk) {
    if (esTransferenciaIngreso(i) && !ingresosUsados.has(i.id)) {
      plan.transferenciasSinPar.push(`Ingreso ${fecha} ${monto}: ${i.description}`);
    }
  }

  // 2. Cuotas: agrupar por (nombre, monto original, cantidad, categoría, mes de la 1.ª cuota).
  const grupos = new Map<string, typeof gastosOk>();
  const sueltos: typeof gastosOk = [];
  for (const x of gastosOk) {
    if (gastosUsados.has(x.g.id)) continue;
    const c = x.g.installments;
    if (!c || !(c.total > 1)) {
      sueltos.push(x);
      continue;
    }
    const inicio = sumarMeses(periodoDe(x.fecha), -(c.current - 1));
    const clave = [
      nombreBase(x.g.description).toLowerCase(),
      aString2Decimales(c.originalAmount),
      c.total,
      x.g.category,
      inicio,
    ].join('|');
    grupos.set(clave, [...(grupos.get(clave) ?? []), x]);
  }

  for (const grupo of grupos.values()) {
    const c = grupo[0]!.g.installments!;
    const ordenado = [...grupo].sort(
      (a, b) => a.g.installments!.current - b.g.installments!.current,
    );
    const numeros = ordenado.map((x) => x.g.installments!.current);
    const inicio = periodoDe(ordenado[0]!.fecha);
    const completo =
      numeros.length === c.total &&
      numeros.every((n, k) => n === k + 1) &&
      ordenado.every((x, k) => mesesEntre(inicio, periodoDe(x.fecha)) === k);
    const descripcion = nombreBase(ordenado[0]!.g.description);
    if (!completo) {
      plan.cuotasSueltas.push({
        descripcion,
        motivo: `cuotas ${numeros.join(', ')} de ${c.total}`,
        cantidad: grupo.length,
      });
      sueltos.push(...grupo);
      continue;
    }
    const cuotas = ordenado.map((x) => ({
      origenId: x.g.id,
      numero: x.g.installments!.current,
      monto: x.monto,
      periodo: periodoDe(x.fecha),
    }));
    plan.compras.push({
      descripcion: descripcion || 'Compra en cuotas',
      categoria: categoriaDe(ordenado[0]!.g.category),
      fecha: ordenado[0]!.fecha,
      // Suma de las cuotas redondeadas (puede diferir del original en centavos).
      montoTotal: aString2Decimales(sumar(...cuotas.map((q) => q.monto))),
      cuotas,
    });
  }

  // 3. El resto: movimientos comunes.
  for (const { g, fecha, monto } of sueltos) {
    plan.movimientos.push({
      origenId: g.id,
      tipo: 'GASTO',
      monto,
      fecha,
      descripcion: g.description.trim() || null,
      categoria: categoriaDe(g.category),
    });
  }
  for (const { i, fecha, monto } of ingresosOk) {
    if (ingresosUsados.has(i.id)) continue;
    plan.movimientos.push({
      origenId: i.id,
      tipo: 'INGRESO',
      monto,
      fecha,
      descripcion: i.description.trim() || null,
      categoria: null,
    });
  }
  plan.movimientos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  return plan;
}

/** "Transferencias" no se migra como categoría (las que quedan sin par van sin categoría). */
const categoriaDe = (nombre: string) => {
  const limpio = nombre?.trim() ?? '';
  return !limpio || limpio.toLowerCase() === 'transferencias' ? null : limpio;
};

// ─── Categorías: vieja → nueva ───────────────────────────────────────────────────────

/** Sin tildes ni mayúsculas, para comparar nombres. */
export const normalizarNombre = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** Nombres de la app vieja que tienen equivalente con otro nombre en las default nuevas. */
const EQUIVALENTES: Record<string, string> = {
  casa: 'vivienda',
  comida: 'alimentacion',
};

/** Nombre de la categoría nueva (existente) que corresponde a una vieja, o null si hay que crearla. */
export function categoriaEquivalente(vieja: string, existentes: string[]): string | null {
  const buscada = EQUIVALENTES[normalizarNombre(vieja)] ?? normalizarNombre(vieja);
  return existentes.find((e) => normalizarNombre(e) === buscada) ?? null;
}

/** Los colores con nombre de la app vieja ("green", "pink") pasan a hex; si no se reconoce, gris. */
export function colorHex(color: string | undefined): string {
  const c = (color ?? '').trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toUpperCase();
  const nombres: Record<string, string> = {
    green: '#16A34A',
    pink: '#EC4899',
    black: '#334155',
    blue: '#2563EB',
    red: '#DC2626',
    yellow: '#EAB308',
    orange: '#F97316',
    purple: '#9333EA',
    gray: '#64748B',
    grey: '#64748B',
  };
  return nombres[c.toLowerCase()] ?? '#64748B';
}

// ─── Reporte ─────────────────────────────────────────────────────────────────────────

export interface TotalMes {
  gastos: string;
  ingresos: string;
}

/** Totales por mes de la app vieja, sin las transferencias descartadas (lo comparable). */
export function totalesViejos(
  gastos: GastoViejo[],
  ingresos: IngresoViejo[],
  plan: PlanMigracion,
): Map<string, TotalMes> {
  const fuera = new Set([
    ...plan.transferenciasDescartadas.flatMap((t) => [t.gastoId, t.ingresoId]),
    ...plan.descartados.map((d) => d.id),
  ]);
  const totales = new Map<string, TotalMes>();
  const de = (p: string) => totales.get(p) ?? { gastos: '0.00', ingresos: '0.00' };
  for (const g of gastos) {
    if (fuera.has(g.id)) continue;
    const p = periodoDe(String(g.date));
    totales.set(p, {
      ...de(p),
      gastos: aString2Decimales(sumar(de(p).gastos, aString2Decimales(g.amount))),
    });
  }
  for (const i of ingresos) {
    if (fuera.has(i.id)) continue;
    const p = periodoDe(String(i.date));
    totales.set(p, {
      ...de(p),
      ingresos: aString2Decimales(sumar(de(p).ingresos, aString2Decimales(i.amount))),
    });
  }
  return totales;
}

/** Totales por mes de lo que se va a crear (movimientos + cuotas por período). */
export function totalesMigrados(plan: PlanMigracion): Map<string, TotalMes> {
  const totales = new Map<string, TotalMes>();
  const de = (p: string) => totales.get(p) ?? { gastos: '0.00', ingresos: '0.00' };
  for (const m of plan.movimientos) {
    const p = periodoDe(m.fecha);
    const t = de(p);
    totales.set(
      p,
      m.tipo === 'GASTO'
        ? { ...t, gastos: aString2Decimales(sumar(t.gastos, m.monto)) }
        : { ...t, ingresos: aString2Decimales(sumar(t.ingresos, m.monto)) },
    );
  }
  for (const c of plan.compras) {
    for (const q of c.cuotas) {
      const t = de(q.periodo);
      totales.set(q.periodo, { ...t, gastos: aString2Decimales(sumar(t.gastos, q.monto)) });
    }
  }
  return totales;
}
