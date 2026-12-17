// Migración del admin de Firestore (efecapitaladmin) a Postgres. PLAN 11.2.
// Lógica pura (con tests en plan.spec.ts): recibe los documentos ya leídos y devuelve lo que
// se va a crear, más los avisos para revisar antes de ejecutar. El runner está en
// scripts/migracion-admin.ts.
//
// Decisión clave: el id de cada fila en Postgres es el id del doc de Firestore. Así:
// - `faktiaReferencia` de los clientes migrados = su id (= lo que Faktia ya conoce) y la de los
//   brokers = `broker:<id>`. Si esto se rompe, Faktia crea receptores duplicados.
// - Mensajes y documentos (que siguen en Firestore) apuntan al mismo id de cliente.
import {
  BROKERS_BASE,
  brokersDeDatos,
  errorSuscripcion,
  facturableEn,
  mismoBroker,
  montoEn,
  nombreCanonicoBroker,
  periodoAFacturar,
  suscripcionActiva,
  type MontoVigente,
  type Suscripcion,
} from '@efe/shared/asesoramiento';
import { aString2Decimales, sumar } from '@efe/shared/dinero';
import { esPeriodoValido, type Periodo } from '@efe/shared/fechas';
import { FiscalSchema, type Fiscal, type PerfilRiesgo } from '@efe/shared/schemas';

/** Un doc de Firestore con los Timestamp ya pasados a Date. */
export interface DocFirestore {
  id: string;
  datos: Record<string, unknown>;
}

export interface EntradaMigracion {
  clientes: DocFirestore[];
  brokers: DocFirestore[];
  planes: DocFirestore[];
  servicios: DocFirestore[];
}

export interface BrokerMigrado {
  id: string;
  faktiaReferencia: string;
  nombre: string;
  email: string | null;
  telefono: string | null;
  notas: string | null;
  fiscal: Fiscal | null;
}

export interface ItemPrecioMigrado {
  id: string;
  nombre: string;
  precio: string;
}

export interface ClienteMigrado {
  id: string;
  faktiaReferencia: string;
  nombre: string;
  apellido: string;
  email: string | null;
  telefono: string | null;
  perfilInversor: PerfilRiesgo | null;
  objetivos: string | null;
  horizonteInversion: string | null;
  fiscal: Fiscal | null;
  notas: { texto: string; fecha: string }[];
  ultimoContacto: Date | null;
  deshabilitadoEn: Date | null;
  motivoDeshabilitacion: string | null;
  creadoEn: Date | null;
  brokerIds: string[];
  suscripcion: Suscripcion | null;
}

export interface PlanMigracion {
  brokers: BrokerMigrado[];
  planes: ItemPrecioMigrado[];
  servicios: ItemPrecioMigrado[];
  clientes: ClienteMigrado[];
  /** Cosas para revisar antes de ejecutar (datos que no se pueden migrar tal cual). */
  avisos: string[];
}

const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const textoONull = (v: unknown): string | null => texto(v) || null;
const fecha = (v: unknown): Date | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
};
const numero = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const esPeriodo = (v: unknown): v is Periodo => typeof v === 'string' && esPeriodoValido(v);

const PERFILES: Record<string, PerfilRiesgo> = {
  conservador: 'CONSERVADOR',
  moderado: 'MODERADO',
  agresivo: 'AGRESIVO',
};

/** Datos fiscales válidos (vacíos opcionales afuera) o null + motivo. */
export function fiscalDe(v: unknown): { fiscal: Fiscal | null; error?: string } {
  if (!v || typeof v !== 'object') return { fiscal: null };
  const limpio = Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => [k, typeof x === 'string' ? x.trim() : x])
      .filter(([, x]) => x !== '' && x !== null && x !== undefined),
  );
  if (Object.keys(limpio).length === 0) return { fiscal: null };
  const r = FiscalSchema.safeParse(limpio);
  return r.success
    ? { fiscal: r.data }
    : { fiscal: null, error: r.error.issues.map((i) => i.path.join('.')).join(', ') };
}

/**
 * Suscripción de Firestore (montos number) → forma de shared (montos string). Si dos montos
 * empiezan el mismo mes queda el último (es lo que hacía el admin al leer).
 */
export function suscripcionDe(
  raw: unknown,
  planesValidos: ReadonlySet<string>,
): { suscripcion: Suscripcion | null; avisos: string[] } {
  if (!raw || typeof raw !== 'object') return { suscripcion: null, avisos: [] };
  const r = raw as Record<string, unknown>;
  const avisos: string[] = [];
  if (!esPeriodo(r.desde)) {
    return { suscripcion: null, avisos: ['tiene suscripción sin mes de alta válido: no se migra'] };
  }
  const porMes = new Map<Periodo, string>();
  for (const v of Array.isArray(r.historial) ? r.historial : []) {
    const x = (v ?? {}) as Record<string, unknown>;
    const monto = numero(x.monto);
    if (monto === null || !esPeriodo(x.desde)) {
      avisos.push('un monto del historial es inválido y se descarta');
      continue;
    }
    if (porMes.has(x.desde)) avisos.push(`dos montos desde ${x.desde}: queda el último`);
    porMes.set(x.desde, aString2Decimales(monto));
  }
  const historial: MontoVigente[] = [...porMes]
    .map(([desde, monto]) => ({ desde, monto }))
    .sort((a, b) => a.desde.localeCompare(b.desde));
  if (historial.length === 0) {
    return {
      suscripcion: null,
      avisos: [...avisos, 'tiene suscripción sin montos: no se migra'],
    };
  }
  let planId = texto(r.planId) || null;
  if (planId && !planesValidos.has(planId)) {
    avisos.push('su plan ya no existe: queda con monto propio, sin plan');
    planId = null;
  }
  const suscripcion: Suscripcion = {
    planId,
    desde: r.desde,
    hasta: esPeriodo(r.hasta) ? r.hasta : null,
    historial,
  };
  const error = errorSuscripcion(suscripcion);
  if (error) avisos.push(`suscripción incoherente (${error}); se migra igual`);
  return { suscripcion, avisos };
}

const itemPrecio = (d: DocFirestore, tipo: string, avisos: string[]): ItemPrecioMigrado | null => {
  const nombre = texto(d.datos.nombre);
  const precio = numero(d.datos.precio);
  if (!nombre || precio === null || precio <= 0) {
    avisos.push(`${tipo} ${d.id} sin nombre o precio válido: no se migra`);
    return null;
  }
  return { id: d.id, nombre, precio: aString2Decimales(precio) };
};

/** Id de un broker que no tenía doc en Firestore (lo nombraba algún cliente). */
export const idBrokerFaltante = (nombre: string) =>
  `migrado-${nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

/**
 * Arma lo que se va a escribir. `brokersExistentes`: los que ya hay en Postgres (por si alguien
 * creó uno con el mismo nombre desde la API): se reusan por nombre en vez de duplicarlos.
 */
export function planificar(
  entrada: EntradaMigracion,
  brokersExistentes: readonly { id: string; nombre: string }[] = [],
): PlanMigracion {
  const avisos: string[] = [];

  // Brokers: uno por nombre canónico (el nombre es único en Postgres).
  const brokers: BrokerMigrado[] = [];
  const idPorNombre = (nombre: string) =>
    [...brokersExistentes, ...brokers].find((b) => mismoBroker(b.nombre, nombre))?.id;
  const ordenBrokers = [...entrada.brokers].sort(
    // Si hay duplicados, gana el que tiene datos fiscales (es al que se le factura).
    (a, b) => Number(Boolean(b.datos.fiscal)) - Number(Boolean(a.datos.fiscal)),
  );
  for (const d of ordenBrokers) {
    const nombre = nombreCanonicoBroker(texto(d.datos.name));
    if (!nombre) {
      avisos.push(`broker ${d.id} sin nombre: no se migra`);
      continue;
    }
    const existente = idPorNombre(nombre);
    if (existente) {
      avisos.push(
        `broker "${nombre}" repetido (doc ${d.id}): se une a ${existente}. Si ya se le facturó con este doc, Faktia lo tiene como otro receptor.`,
      );
      continue;
    }
    const { fiscal, error } = fiscalDe(d.datos.fiscal);
    if (error)
      avisos.push(`broker "${nombre}": datos fiscales incompletos (${error}), no se migran`);
    brokers.push({
      id: d.id,
      faktiaReferencia: `broker:${d.id}`,
      nombre,
      email: textoONull(d.datos.email),
      telefono: textoONull(d.datos.phone),
      notas: textoONull(d.datos.notes),
      fiscal,
    });
  }

  const planes = entrada.planes
    .map((d) => itemPrecio(d, 'plan', avisos))
    .filter((p): p is ItemPrecioMigrado => p !== null);
  const servicios = entrada.servicios
    .map((d) => itemPrecio(d, 'servicio', avisos))
    .filter((p): p is ItemPrecioMigrado => p !== null);
  const idsPlanes = new Set(planes.map((p) => p.id));

  const asegurarBroker = (nombre: string): string => {
    const id = idPorNombre(nombre);
    if (id) return id;
    const nuevo = idBrokerFaltante(nombre);
    if (!(BROKERS_BASE as readonly string[]).includes(nombre)) {
      avisos.push(`broker "${nombre}" lo usa un cliente pero no estaba en la lista: se crea`);
    }
    brokers.push({
      id: nuevo,
      faktiaReferencia: `broker:${nuevo}`,
      nombre,
      email: null,
      telefono: null,
      notas: null,
      fiscal: null,
    });
    return nuevo;
  };

  const clientes: ClienteMigrado[] = entrada.clientes.map((d) => {
    const x = d.datos;
    const nombre = texto(x.firstName);
    const apellido = texto(x.lastName);
    const quien = `${nombre} ${apellido}`.trim() || d.id;
    const aviso = (m: string) => avisos.push(`cliente "${quien}": ${m}`);
    if (!nombre || !apellido) aviso('le falta nombre o apellido');

    const { fiscal, error } = fiscalDe(x.fiscal);
    if (error) aviso(`datos fiscales incompletos (${error}), no se migran`);
    const sus = suscripcionDe(x.suscripcion, idsPlanes);
    sus.avisos.forEach(aviso);
    const perfilTexto = texto(x.investorProfile).toLowerCase();
    const perfil = PERFILES[perfilTexto] ?? null;
    if (perfilTexto && !perfil)
      aviso(`perfil "${texto(x.investorProfile)}" desconocido: queda vacío`);
    const creadoEn = fecha(x.createdAt);
    const brokerIds = brokersDeDatos(x).map((n) =>
      asegurarBroker(
        nombreCanonicoBroker(
          n,
          brokers.map((b) => b.nombre),
        ),
      ),
    );

    return {
      id: d.id,
      faktiaReferencia: d.id,
      nombre,
      apellido,
      email: textoONull(x.email),
      telefono: textoONull(x.phone),
      perfilInversor: perfil,
      objetivos: textoONull(x.objectives),
      horizonteInversion: textoONull(x.investmentHorizon),
      fiscal,
      notas: (Array.isArray(x.notes) ? x.notes : [])
        .map((n) => (n ?? {}) as Record<string, unknown>)
        .filter((n) => texto(n.text))
        .map((n) => ({
          texto: texto(n.text).slice(0, 5000),
          fecha: (fecha(n.date) ?? creadoEn ?? new Date(0)).toISOString(),
        })),
      ultimoContacto: fecha(x.lastContact),
      deshabilitadoEn: fecha(x.deshabilitadoEn),
      motivoDeshabilitacion: textoONull(x.motivoDeshabilitacion),
      creadoEn,
      brokerIds: [...new Set(brokerIds)],
      suscripcion: sus.suscripcion,
    };
  });

  return { brokers, planes, servicios, clientes, avisos };
}

export interface Resumen {
  brokers: number;
  brokersConFiscal: number;
  planes: number;
  servicios: number;
  clientes: number;
  habilitados: number;
  deshabilitados: number;
  conFiscal: number;
  conSuscripcion: number;
  suscripcionesActivas: number;
  /** Mes vencido: lo que hoy se factura en Facturación mensual. */
  periodo: Periodo;
  facturablesEnPeriodo: number;
  totalPeriodo: string;
  notas: number;
}

/** Totales para comparar con lo que muestra el admin hoy (Dashboard y Facturación mensual). */
export function resumir(p: PlanMigracion, actual?: Periodo): Resumen {
  const periodo = periodoAFacturar(actual);
  const habilitados = p.clientes.filter((c) => !c.deshabilitadoEn);
  const facturables = habilitados.filter((c) => facturableEn(c.suscripcion, periodo));
  return {
    brokers: p.brokers.length,
    brokersConFiscal: p.brokers.filter((b) => b.fiscal).length,
    planes: p.planes.length,
    servicios: p.servicios.length,
    clientes: p.clientes.length,
    habilitados: habilitados.length,
    deshabilitados: p.clientes.length - habilitados.length,
    conFiscal: p.clientes.filter((c) => c.fiscal).length,
    conSuscripcion: p.clientes.filter((c) => c.suscripcion).length,
    suscripcionesActivas: habilitados.filter(
      (c) => c.suscripcion && suscripcionActiva(c.suscripcion, actual),
    ).length,
    periodo,
    facturablesEnPeriodo: facturables.length,
    totalPeriodo: aString2Decimales(
      sumar(...facturables.map((c) => montoEn(c.suscripcion!, periodo) ?? '0')),
    ),
    notas: p.clientes.reduce((a, c) => a + c.notas.length, 0),
  };
}
