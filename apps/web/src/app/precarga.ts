import { hoy, periodoDe } from '@efe/shared/fechas';
import type { QueryClient } from '@tanstack/react-query';
import { obtenerResumenMensual } from '@/features/dashboard/api';
import { obtenerIndicadores } from '@/features/indicadores/api';
import { listarObjetivos } from '@/features/objetivos/api';
import { obtenerMe } from '@/features/perfil/api';
import { listarTarjetas, obtenerCompromisos } from '@/features/tarjetas/api';
import { guardarMe, leerMe } from '@/lib/me-guardado';

/**
 * Pide en paralelo, apenas Firebase confirma la sesión, todo lo que necesita la primera
 * pantalla: /me y los datos del Inicio. Así no se espera a /me para recién después pedir
 * el resto, ni a que baje el JavaScript del Inicio. Las claves y funciones son las mismas
 * que usan los hooks: cuando la pantalla monta, los datos ya están (o ya vienen en camino).
 */
export function precargarSesion(queryClient: QueryClient, uid: string): void {
  const opciones = { staleTime: 30_000 };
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
    ...opciones,
  });
  if (window.location.pathname !== '/') return;
  const periodo = periodoDe(hoy());
  void queryClient.prefetchQuery({
    queryKey: ['resumen', 'mensual', periodo],
    queryFn: () => obtenerResumenMensual(periodo),
    ...opciones,
  });
  void queryClient.prefetchQuery({ queryKey: ['tarjetas'], queryFn: listarTarjetas, ...opciones });
  // El Inicio del mes en curso pide los compromisos de 2 meses.
  void queryClient.prefetchQuery({
    queryKey: ['tarjetas', 'compromisos', 2],
    queryFn: () => obtenerCompromisos(2),
    ...opciones,
  });
  void queryClient.prefetchQuery({
    queryKey: ['objetivos'],
    queryFn: listarObjetivos,
    ...opciones,
  });
}

/** Los indicadores son públicos: se piden al abrir la app, sin esperar a la sesión. */
export function precargarPublico(queryClient: QueryClient): void {
  const ruta = window.location.pathname;
  if (ruta !== '/' && ruta !== '/indicadores') return;
  void queryClient.prefetchQuery({
    queryKey: ['indicadores'],
    queryFn: obtenerIndicadores,
    staleTime: 5 * 60_000,
  });
}
