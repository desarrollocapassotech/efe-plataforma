import type { ONDetalle, ONResumida } from '@efe/shared/schemas';
import { api } from '@/lib/api';

/** ONs publicadas y no vencidas, con el análisis al último precio (requiere `analizador_on`). */
export const listarONs = () => api<ONResumida[]>('/ons');

export const obtenerON = (ticker: string) => api<ONDetalle>(`/ons/${encodeURIComponent(ticker)}`);
