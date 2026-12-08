import { useQuery } from '@tanstack/react-query';
import { obtenerIndicadores } from './api';

/** La API los cachea 5 minutos: no tiene sentido pedirlos más seguido. */
const CINCO_MINUTOS = 5 * 60_000;

export function useIndicadores() {
  return useQuery({
    queryKey: ['indicadores'],
    queryFn: obtenerIndicadores,
    staleTime: CINCO_MINUTOS,
  });
}
