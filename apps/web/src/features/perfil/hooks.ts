import type { Feature } from '@efe/shared/features';
import type { ActualizarMe } from '@efe/shared/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { guardarMe, leerMe } from '@/lib/me-guardado';
import { aceptarTerminos, actualizarMe, obtenerMe, restaurarCuenta } from './api';

export const claveMe = ['me'] as const;

/**
 * Usuario de la plataforma (GET /me). La primera llamada crea el usuario en la API.
 * Arranca con la copia de la última visita (si es del mismo usuario): la app se muestra al
 * instante y /me se actualiza en segundo plano. Ver lib/me-guardado.ts.
 */
export function useMe() {
  const { usuario } = useAuth();
  return useQuery({
    queryKey: claveMe,
    queryFn: async () => {
      const me = await obtenerMe();
      if (usuario) guardarMe(usuario.uid, me);
      return me;
    },
    enabled: usuario !== null,
    initialData: () => (usuario ? leerMe(usuario.uid) : undefined),
    // Vieja a propósito: con la copia guardada igual se pide /me enseguida.
    initialDataUpdatedAt: 0,
  });
}

export function useActualizarMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: ActualizarMe) => actualizarMe(datos),
    onSuccess: (me) => queryClient.setQueryData(claveMe, me),
  });
}

/** true si el plan del usuario incluye la feature (para mostrar, ocultar u ofrecer upgrade). */
export function useFeature(feature: Feature): boolean {
  const { data } = useMe();
  return data?.features.includes(feature) ?? false;
}

export function useAceptarTerminos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: aceptarTerminos,
    onSuccess: (me) => queryClient.setQueryData(claveMe, me),
  });
}

export function useRestaurarCuenta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: restaurarCuenta,
    onSuccess: (me) => queryClient.setQueryData(claveMe, me),
  });
}
