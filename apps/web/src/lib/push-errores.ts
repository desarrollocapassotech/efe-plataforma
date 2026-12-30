import { ApiError } from './api-error';

/**
 * Texto para el usuario cuando falla activar las notificaciones. Los errores del navegador y
 * de Firebase vienen en inglés y técnicos ("Registration failed - push service error"):
 * acá se traducen a qué hacer. Los de la API ya vienen en castellano.
 */
export function mensajeErrorPush(
  error: unknown,
  { esBrave = false, userAgent = '' }: { esBrave?: boolean; userAgent?: string } = {},
): string {
  if (error instanceof ApiError) return error.message;
  const nombre = error instanceof Error ? error.name : '';
  const texto = error instanceof Error ? error.message : String(error ?? '');

  if (/todav[ií]a no termin[oó] de instalarse/i.test(texto)) return texto;
  if (/permission-blocked|permission.*(denied|blocked)/i.test(texto)) {
    return 'Las notificaciones están bloqueadas en este navegador.';
  }
  if (esBrave) {
    return 'En Brave activá "Usar los servicios de Google para mensajes push" en Configuración → Privacidad y volvé a intentar.';
  }
  if (
    nombre === 'AbortError' ||
    /push service|registration failed|subscrib|token-subscribe-failed|push.*fail/i.test(texto)
  ) {
    // Xiaomi (MIUI) suele frenar los servicios de Google en segundo plano.
    if (/xiaomi|redmi|poco|\bmi \d/i.test(userAgent)) {
      return 'El celular no dejó conectar las notificaciones. En Ajustes → Apps, dale a Chrome y a Servicios de Google Play "Inicio automático" y batería "Sin restricciones", y volvé a intentar.';
    }
    return 'El navegador no pudo conectarse al servicio de notificaciones. Probá de nuevo en un rato.';
  }
  if (/network|failed to fetch|offline/i.test(texto)) {
    return 'Sin conexión. Probá de nuevo cuando tengas internet.';
  }
  return 'No se pudieron activar las notificaciones. Probá de nuevo.';
}
