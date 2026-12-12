/** Estado de los recordatorios push en este dispositivo (lógica pura, ver push.ts). */

/**
 * - no-disponible: falta la config de FCM o el navegador no soporta push.
 * - instalar-iphone: Safari en iPhone/iPad solo permite push con la app en la pantalla de inicio.
 * - bloqueado: el usuario rechazó el permiso (se cambia desde el navegador).
 * - pendiente: se puede activar en este dispositivo.
 * - activo: el permiso está dado.
 */
export type EstadoPush = 'no-disponible' | 'instalar-iphone' | 'bloqueado' | 'pendiente' | 'activo';

export interface EntornoPush {
  configurado: boolean;
  soportaPush: boolean;
  esIos: boolean;
  instalada: boolean;
  permiso: NotificationPermission | null;
}

export function calcularEstadoPush(e: EntornoPush): EstadoPush {
  if (!e.configurado) return 'no-disponible';
  if (e.esIos && !e.instalada) return 'instalar-iphone';
  if (!e.soportaPush || e.permiso === null) return 'no-disponible';
  if (e.permiso === 'denied') return 'bloqueado';
  if (e.permiso === 'granted') return 'activo';
  return 'pendiente';
}
