import type { CategoriaInforme } from '@efe/shared/schemas';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { listarInformes, obtenerInforme } from './api';

export const claveInformes = ['informes'] as const;

/** Informes publicados, del más nuevo al más viejo, con "ver más" (cursor de la API). */
export function useInformes(categoria: CategoriaInforme | null) {
  return useInfiniteQuery({
    queryKey: [...claveInformes, 'lista', categoria],
    queryFn: ({ pageParam }) => listarInformes(categoria, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.nextCursor,
  });
}

export function useInforme(slug: string) {
  return useQuery({
    queryKey: [...claveInformes, 'detalle', slug],
    queryFn: () => obtenerInforme(slug),
  });
}
