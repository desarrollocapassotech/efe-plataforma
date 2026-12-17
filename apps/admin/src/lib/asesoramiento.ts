/**
 * Clientes, brokers, planes y servicios del admin, contra la API de la plataforma (PLAN 11.3).
 * Antes vivían en Firestore; la API los guarda en Postgres. Este módulo traduce entre la forma
 * de la API (@efe/shared/schemas: montos string, perfiles en mayúscula, notas {texto, fecha}) y
 * los tipos que usan las pantallas del admin (src/types), así las pantallas no cambian.
 *
 * Los ids de los clientes y brokers migrados son los de Firestore, y `faktiaReferencia` es lo que
 * Faktia tiene como referenciaExterna: para facturar se usa siempre `faktiaReferencia`, nunca el id.
 */
import type {
  BrokerAsesoramiento,
  ClienteAsesoramiento,
  CrearBroker,
  CrearCliente,
  PerfilRiesgo,
  PlanAsesoramiento,
  ResultadoLote,
  ServicioAsesoramiento,
  SuscripcionCliente,
} from '@efe/shared/schemas';
import { apiEfe, query } from '@/lib/api-efe';
import type { Broker, Client, Note, Plan, Servicio, Suscripcion } from '@/types';

const BASE = '/api/v1/admin/asesoramiento';

// ── API → admin ─────────────────────────────────────────────────────────────

const PERFIL_ADMIN: Record<PerfilRiesgo, Client['investorProfile']> = {
  CONSERVADOR: 'Conservador',
  MODERADO: 'Moderado',
  AGRESIVO: 'Agresivo',
};
/** El formulario guarda el perfil en minúsculas: se compara sin distinguir mayúsculas. */
const PERFIL_API: Record<string, PerfilRiesgo> = {
  conservador: 'CONSERVADOR',
  moderado: 'MODERADO',
  agresivo: 'AGRESIVO',
};

const numero = (s: string) => Number(s);

export function suscripcionDeApi(
  s: Pick<SuscripcionCliente, 'planId' | 'desde' | 'hasta' | 'historial'> | null,
): Suscripcion | undefined {
  if (!s) return undefined;
  return {
    planId: s.planId,
    desde: s.desde,
    hasta: s.hasta,
    historial: s.historial.map((h) => ({ monto: numero(h.monto), desde: h.desde })),
  };
}

export function clienteDeApi(c: ClienteAsesoramiento): Client {
  const creado = new Date(c.creadoEn);
  return {
    id: c.id,
    faktiaReferencia: c.faktiaReferencia,
    firstName: c.nombre,
    lastName: c.apellido,
    email: c.email ?? '',
    phone: c.telefono ?? '',
    // Igual que con Firestore: sin perfil cargado se muestra Moderado.
    investorProfile: c.perfilInversor ? PERFIL_ADMIN[c.perfilInversor] : 'Moderado',
    objectives: c.objetivos ?? '',
    investmentHorizon: c.horizonteInversion ?? '',
    brokers: c.brokers.map((b) => b.nombre),
    fiscal: c.fiscal ?? undefined,
    suscripcion: suscripcionDeApi(c.suscripcion),
    notes: c.notas.map((n) => ({ text: n.texto, date: n.fecha })),
    lastContact: c.ultimoContacto ? new Date(c.ultimoContacto) : creado,
    createdAt: creado,
    deshabilitadoEn: c.deshabilitadoEn ? new Date(c.deshabilitadoEn) : null,
    motivoDeshabilitacion: c.motivoDeshabilitacion ?? undefined,
  };
}

export function brokerDeApi(b: BrokerAsesoramiento): Broker {
  return {
    id: b.id,
    faktiaReferencia: b.faktiaReferencia,
    name: b.nombre,
    email: b.email ?? undefined,
    phone: b.telefono ?? undefined,
    notes: b.notas ?? undefined,
    fiscal: b.fiscal ?? undefined,
  };
}

export const planDeApi = (p: PlanAsesoramiento): Plan => ({
  id: p.id,
  nombre: p.nombre,
  precio: numero(p.precio),
});

export const servicioDeApi = (s: ServicioAsesoramiento): Servicio => ({
  id: s.id,
  nombre: s.nombre,
  precio: numero(s.precio),
});

// ── admin → API ─────────────────────────────────────────────────────────────

export const montoApi = (n: number) => n.toFixed(2);

const textoONull = (v: string | undefined) => {
  const t = v?.trim();
  return t ? t : null;
};

export const notasApi = (notas: Note[]) =>
  notas
    .filter((n) => n.text.trim())
    .map((n) => {
      const fecha = new Date(n.date);
      return {
        texto: n.text.trim(),
        fecha: (Number.isNaN(fecha.getTime()) ? new Date() : fecha).toISOString(),
      };
    });

export function suscripcionApi(s: Suscripcion): SuscripcionCliente {
  return {
    planId: s.planId ?? null,
    desde: s.desde,
    hasta: s.hasta ?? null,
    historial: s.historial.map((h) => ({ monto: montoApi(h.monto), desde: h.desde })),
  };
}

/**
 * Campos del cliente para crear o actualizar. Solo incluye lo que viene en `c` (en una
 * actualización, lo que no se manda no se toca). Los brokers van aparte, como ids.
 */
export function camposClienteApi(c: Partial<Client>): Omit<
  CrearCliente,
  'nombre' | 'apellido' | 'brokerIds'
> & {
  nombre?: string;
  apellido?: string;
} {
  const d: ReturnType<typeof camposClienteApi> = {};
  if (typeof c.firstName === 'string') d.nombre = c.firstName.trim();
  if (typeof c.lastName === 'string') d.apellido = c.lastName.trim();
  if (typeof c.email === 'string') d.email = textoONull(c.email);
  if (typeof c.phone === 'string') d.telefono = textoONull(c.phone);
  if (typeof c.investorProfile === 'string')
    d.perfilInversor = PERFIL_API[c.investorProfile.toLowerCase()] ?? null;
  if (typeof c.objectives === 'string') d.objetivos = textoONull(c.objectives);
  if (typeof c.investmentHorizon === 'string')
    d.horizonteInversion = textoONull(c.investmentHorizon);
  if ('fiscal' in c) d.fiscal = c.fiscal ?? null;
  if (Array.isArray(c.notes)) d.notas = notasApi(c.notes);
  if (c.lastContact) d.ultimoContacto = new Date(c.lastContact).toISOString();
  return d;
}

export function brokerApi(b: Omit<Broker, 'id' | 'faktiaReferencia'>): CrearBroker {
  return {
    nombre: b.name.trim().replace(/\s+/g, ' '),
    email: textoONull(b.email),
    telefono: textoONull(b.phone),
    notas: textoONull(b.notes),
    fiscal: b.fiscal ?? null,
  };
}

// ── Llamadas ────────────────────────────────────────────────────────────────

export const apiAsesoramiento = {
  clientes: async () =>
    (await apiEfe<ClienteAsesoramiento[]>(`${BASE}/clientes${query({ estado: 'todos' })}`)).map(
      clienteDeApi,
    ),
  crearCliente: (d: CrearCliente) =>
    apiEfe<ClienteAsesoramiento>(`${BASE}/clientes`, { method: 'POST', body: d }),
  actualizarCliente: (id: string, d: Partial<CrearCliente>) =>
    apiEfe<ClienteAsesoramiento>(`${BASE}/clientes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: d,
    }),
  deshabilitarCliente: (id: string, d: { motivo?: string; darDeBajaSuscripcion: boolean }) =>
    apiEfe<ClienteAsesoramiento>(`${BASE}/clientes/${encodeURIComponent(id)}/deshabilitar`, {
      method: 'POST',
      body: d,
    }),
  habilitarCliente: (id: string) =>
    apiEfe<ClienteAsesoramiento>(`${BASE}/clientes/${encodeURIComponent(id)}/habilitar`, {
      method: 'POST',
    }),
  guardarSuscripcion: (id: string, s: Suscripcion | null | undefined) =>
    s
      ? apiEfe<ClienteAsesoramiento>(`${BASE}/clientes/${encodeURIComponent(id)}/suscripcion`, {
          method: 'PUT',
          body: suscripcionApi(s),
        })
      : apiEfe<ClienteAsesoramiento>(`${BASE}/clientes/${encodeURIComponent(id)}/suscripcion`, {
          method: 'DELETE',
        }),
  eliminarCliente: (id: string) =>
    apiEfe<null>(`${BASE}/clientes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  brokers: async () => (await apiEfe<BrokerAsesoramiento[]>(`${BASE}/brokers`)).map(brokerDeApi),
  crearBroker: async (d: CrearBroker) =>
    brokerDeApi(await apiEfe<BrokerAsesoramiento>(`${BASE}/brokers`, { method: 'POST', body: d })),
  actualizarBroker: (id: string, d: CrearBroker) =>
    apiEfe<BrokerAsesoramiento>(`${BASE}/brokers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: d,
    }),
  borrarBroker: (id: string) =>
    apiEfe<null>(`${BASE}/brokers/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  planes: async () => (await apiEfe<PlanAsesoramiento[]>(`${BASE}/planes`)).map(planDeApi),
  crearPlan: (nombre: string, precio: number) =>
    apiEfe<PlanAsesoramiento>(`${BASE}/planes`, {
      method: 'POST',
      body: { nombre: nombre.trim(), precio: montoApi(precio) },
    }),
  renombrarPlan: (id: string, nombre: string) =>
    apiEfe<PlanAsesoramiento>(`${BASE}/planes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { nombre: nombre.trim() },
    }),
  borrarPlan: (id: string) =>
    apiEfe<null>(`${BASE}/planes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  actualizarPrecioPlan: (id: string, precio: number, clienteIds: string[]) =>
    apiEfe<ResultadoLote>(`${BASE}/planes/${encodeURIComponent(id)}/precio`, {
      method: 'POST',
      body: { precio: montoApi(precio), clienteIds },
    }),

  servicios: async () =>
    (await apiEfe<ServicioAsesoramiento[]>(`${BASE}/servicios`)).map(servicioDeApi),
  crearServicio: (nombre: string, precio: number) =>
    apiEfe<ServicioAsesoramiento>(`${BASE}/servicios`, {
      method: 'POST',
      body: { nombre: nombre.trim(), precio: montoApi(precio) },
    }),
  actualizarServicio: (id: string, nombre: string, precio: number) =>
    apiEfe<ServicioAsesoramiento>(`${BASE}/servicios/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { nombre: nombre.trim(), precio: montoApi(precio) },
    }),
  borrarServicio: (id: string) =>
    apiEfe<null>(`${BASE}/servicios/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
