import type { QueryClient } from '@tanstack/react-query';
import { obtenerIndicadores } from '@/features/indicadores/api';
import { obtenerMe } from '@/features/perfil/api';
import { guardarMe, leerMe } from '@/lib/me-guardado';

/**
 * Pide /me apenas Firebase confirma la sesión, sin esperar a que baje el JavaScript de la
 * primera pantalla. La clave y la función son las mismas que usa el hook: cuando la
 * pantalla monta, el dato ya está (o ya viene en camino).
 * El Inicio está en construcción: cuando se rehaga, sumar acá la precarga de sus datos.
 */
export function precargarSesion(queryClient: QueryClient, uid: string): void {
  // La copia de la última visita entra como dato viejo (updatedAt 0): se muestra ya y la
  // precarga igual pide /me porque está vencida.
  const guardado = leerMe(uid);
  if (guardado && !queryClient.getQueryData(['me'])) {
    queryClient.setQueryData(['me'], guardado, { updatedAt: 0 });
  }
  void queryClient.prefetchQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const me = await obtenerMe();
      guardarMe(uid, me);
      return me;
    },
    staleTime: 30_000,
  });
}

/** Los indicadores son públicos: se piden al abrir la app, sin esperar a la sesión. */
export function precargarPublico(queryClient: QueryClient): void {
  if (window.location.pathname !== '/indicadores') return;
  void queryClient.prefetchQuery({
    queryKey: ['indicadores'],
    queryFn: obtenerIndicadores,
    staleTime: 5 * 60_000,
  });
}
