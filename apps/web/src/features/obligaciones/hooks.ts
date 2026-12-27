import { useQuery } from '@tanstack/react-query';
import { useMe } from '@/features/perfil/hooks';
import { calendarioONs, listarONs, obtenerON, preciosActualizados } from './api';

export const claveONs = ['ons'] as const;

export type AccesoAnalizador = 'cargando' | 'error' | 'si' | 'no';

/**
 * Si el plan incluye el analizador. Distingue "todavía no se sabe" de "no lo incluye", así
 * mientras carga /me no aparece por un instante el aviso de Premium.
 */
export function useAccesoAnalizador(): { acceso: AccesoAnalizador; reintentar: () => void } {
  const me = useMe();
  const reintentar = () => void me.refetch();
  if (me.data) {
    return { acceso: me.data.features.includes('analizador_on') ? 'si' : 'no', reintentar };
  }
  return { acceso: me.isError ? 'error' : 'cargando', reintentar };
}

/** En horario de mercado los precios cambian cada 20 min: se vuelven a pedir cada 5. */
const REFRESCO_PRECIOS_MS = 5 * 60_000;

export function useONs(habilitado: boolean) {
  return useQuery({
    queryKey: [...claveONs, 'lista'],
    queryFn: listarONs,
    enabled: habilitado,
    refetchInterval: REFRESCO_PRECIOS_MS,
  });
}

export function usePreciosActualizados(habilitado: boolean) {
  return useQuery({
    queryKey: [...claveONs, 'precios-actualizados'],
    queryFn: preciosActualizados,
    enabled: habilitado,
    refetchInterval: REFRESCO_PRECIOS_MS,
  });
}

export function useON(ticker: string, habilitado: boolean) {
  return useQuery({
    queryKey: [...claveONs, 'detalle', ticker.toUpperCase()],
    queryFn: () => obtenerON(ticker),
    enabled: habilitado && ticker !== '',
  });
}

export function useCalendarioONs(monitor: boolean, habilitado: boolean) {
  return useQuery({
    queryKey: [...claveONs, 'calendario', monitor],
    queryFn: () => calendarioONs(monitor),
    enabled: habilitado,
  });
}
