/** Estado de los recordatorios push en este dispositivo (lógica pura, ver push.ts). */

/**
 * - no-disponible: falta la config de FCM o el navegador no soporta push.
 * - instalar-iphone: Safari en iPhone/iPad solo permite push con la app en la pantalla de inicio.
 * - bloqueado: el usuario rechazó el permiso (se cambia desde el navegador).
 * - pendiente: se puede activar en este dispositivo.
 * - activo: el permiso está dado y este dispositivo quedó registrado en la API.
 *   Con el permiso dado pero sin registro (falló el registro) sigue en pendiente, para reintentar.
 */
export type EstadoPush = 'no-disponible' | 'instalar-iphone' | 'bloqueado' | 'pendiente' | 'activo';

export interface EntornoPush {
  configurado: boolean;
  soportaPush: boolean;
  esIos: boolean;
  instalada: boolean;
  permiso: NotificationPermission | null;
  /** Este dispositivo ya se registró en la API (hay token guardado). */
  registrado: boolean;
}

export function calcularEstadoPush(e: EntornoPush): EstadoPush {
  if (!e.configurado) return 'no-disponible';
  if (e.esIos && !e.instalada) return 'instalar-iphone';
  if (!e.soportaPush || e.permiso === null) return 'no-disponible';
  if (e.permiso === 'denied') return 'bloqueado';
  if (e.permiso === 'granted') return e.registrado ? 'activo' : 'pendiente';
  return 'pendiente';
}
