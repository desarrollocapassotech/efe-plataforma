import type {
  CalendarioONs,
  ONDetalle,
  ONResumida,
  PreciosActualizados,
} from '@efe/shared/schemas';
import { api } from '@/lib/api';

/** ONs publicadas y no vencidas, con el análisis al último precio (requiere `analizador_on`). */
export const listarONs = () => api<ONResumida[]>('/ons');

export const obtenerON = (ticker: string) => api<ONDetalle>(`/ons/${encodeURIComponent(ticker)}`);

/** Pagos de los próximos 12 meses, por mes (cada 100 VN). `monitor` limita a las del monitor. */
export const calendarioONs = (monitor: boolean) =>
  api<CalendarioONs>(`/ons/calendario${monitor ? '?monitor=true' : ''}`);

/** Cuándo se actualizaron los precios por última vez (automática o carga de EFE). */
export const preciosActualizados = () => api<PreciosActualizados>('/ons/precios-actualizados');
