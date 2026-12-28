import type {
  CargarPrecioON,
  ConfigPreciosAutomaticos,
  EstadoPreciosAutomaticos,
  CargarPreciosON,
  ClasificacionEmisor,
  EmisorAdmin,
  GuardarEmisor,
  GuardarON,
  MonedaEmisionON,
  ONAdmin,
  ResultadoCargaPrecios,
  TablaPreciosTraida,
} from '@efe/shared/schemas';
import { formatearDecimal } from '@efe/shared/renta-fija';
import { apiEfe } from '@/lib/api-efe';

export {
  CLASIFICACIONES_EMISOR,
  ETIQUETAS_CLASIFICACION_EMISOR,
  ETIQUETAS_FRECUENCIA_ON,
  ETIQUETAS_LEY_ON,
  ETIQUETAS_MONEDA_EMISION_ON,
  ETIQUETAS_MONEDA_PAGO_ON,
  ETIQUETAS_TIPO_TASA_ON,
  LEYES_ON,
  LIMITES_ON,
  MONEDAS_EMISION_ON,
  MONEDAS_PAGO_ON,
  TIPOS_TASA_ON,
} from '@efe/shared/schemas';

export const CLAVE_EMISORES = ['admin', 'emisores'] as const;
export const CLAVE_ONS = ['admin', 'ons'] as const;
/** Cuelga de CLAVE_ONS: al invalidar las ON (por ejemplo, al pegar precios) se refresca también. */
export const CLAVE_PRECIOS_AUTOMATICOS = [...CLAVE_ONS, 'precios-automaticos'] as const;

export const emisoresApi = {
  listar: () => apiEfe<EmisorAdmin[]>('/admin/emisores'),
  crear: (datos: GuardarEmisor) =>
    apiEfe<EmisorAdmin>('/admin/emisores', { method: 'POST', body: datos }),
  editar: (id: string, datos: GuardarEmisor) =>
    apiEfe<EmisorAdmin>(`/admin/emisores/${id}`, { method: 'PUT', body: datos }),
  eliminar: (id: string) => apiEfe<void>(`/admin/emisores/${id}`, { method: 'DELETE' }),
};

export const onsApi = {
  listar: () => apiEfe<ONAdmin[]>('/admin/ons'),
  obtener: (id: string) => apiEfe<ONAdmin>(`/admin/ons/${id}`),
  crear: (datos: GuardarON) => apiEfe<ONAdmin>('/admin/ons', { method: 'POST', body: datos }),
  editar: (id: string, datos: GuardarON) =>
    apiEfe<ONAdmin>(`/admin/ons/${id}`, { method: 'PUT', body: datos }),
  eliminar: (id: string) => apiEfe<void>(`/admin/ons/${id}`, { method: 'DELETE' }),
  cargarPrecio: (id: string, datos: CargarPrecioON) =>
    apiEfe<ONAdmin>(`/admin/ons/${id}/precios`, { method: 'POST', body: datos }),
  cargarPrecios: (datos: CargarPreciosON) =>
    apiEfe<ResultadoCargaPrecios>('/admin/ons/precios', { method: 'POST', body: datos }),
  eliminarPrecio: (id: string, fecha: string) =>
    apiEfe<void>(`/admin/ons/${id}/precios/${fecha}`, { method: 'DELETE' }),
  /** La tabla pública de IOL, leída por la API, para el pegado de precios. */
  traerTablaIOL: () => apiEfe<TablaPreciosTraida>('/admin/ons/precios/iol'),
  estadoPrecios: () => apiEfe<EstadoPreciosAutomaticos>('/admin/ons/precios-automaticos'),
  configurarPrecios: (datos: ConfigPreciosAutomaticos) =>
    apiEfe<EstadoPreciosAutomaticos>('/admin/ons/precios-automaticos', {
      method: 'PUT',
      body: datos,
    }),
  actualizarPreciosAhora: () =>
    apiEfe<EstadoPreciosAutomaticos>('/admin/ons/precios-automaticos/ahora', { method: 'POST' }),
};

/** Lo que se manda al guardar, a partir de la ON como la devuelve la API. */
export const guardarDesdeON = (on: ONAdmin, cambios: Partial<GuardarON> = {}): GuardarON => ({
  ticker: on.ticker,
  nombre: on.nombre,
  emisorId: on.emisor.id,
  monedaEmision: on.monedaEmision,
  ley: on.ley,
  fechaEmision: on.fechaEmision,
  fechaVencimiento: on.fechaVencimiento,
  tasaAnual: on.tasaAnual,
  tipoTasa: on.tipoTasa,
  descripcionTasa: on.descripcionTasa,
  frecuencia: on.frecuencia,
  amortizacion: on.amortizacion,
  calificacion: on.calificacion,
  calificadora: on.calificadora,
  laminaMinima: on.laminaMinima,
  notas: on.notas,
  publicada: on.publicada,
  monedaPago: on.monedaPago,
  enMonitor: on.enMonitor,
  enCurvaPrincipal: on.enCurvaPrincipal,
  revisar: on.revisar,
  camposRevisar: on.camposRevisar,
  origenDatos: on.origenDatos,
  motivoRevision: on.motivoRevision,
  flujos: on.flujos,
  ...cambios,
});

/** Color del semáforo de cada emisor (tokens del tema). */
export const COLOR_CLASIFICACION: Record<ClasificacionEmisor, string> = {
  VERDE: 'bg-success',
  AMARILLO: 'bg-warning',
  ROJO: 'bg-destructive',
};

export const NOMBRE_CORTO_CLASIFICACION: Record<ClasificacionEmisor, string> = {
  VERDE: 'Verde',
  AMARILLO: 'Amarillo',
  ROJO: 'Rojo',
};

/** En qué cargar el precio según la moneda de la ON. */
export const AYUDA_PRECIO: Record<MonedaEmisionON, string> = {
  USD: 'Precio en dólares cada 100 de valor nominal (la especie que termina en D, dólar MEP).',
  DOLAR_LINKED:
    'Precio en dólares cada 100 de valor nominal: el precio en pesos dividido el dólar oficial del día.',
  ARS: 'Precio en pesos cada 100 de valor nominal.',
};

export const simboloMoneda = (moneda: MonedaEmisionON) => (moneda === 'ARS' ? '$' : 'US$');

/** "1234.5" → "1.234,50"; null → "—". */
export const numero = (valor: string | null, decimales = 2) =>
  valor === null ? '—' : formatearDecimal(valor, decimales);
