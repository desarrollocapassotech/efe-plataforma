import type { Me } from '@efe/shared/schemas';

/**
 * Copia local de GET /me para mostrar la app al instante en la próxima visita (después se
 * actualiza contra la API). Solo /me (nombre, email, plan, features), nunca datos
 * financieros. Se guarda por usuario y se borra al cerrar sesión o cambiar de usuario.
 */
const CLAVE = 'efe:me';

export function leerMe(uid: string): Me | undefined {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (!crudo) return undefined;
    const guardado = JSON.parse(crudo) as { uid?: string; me?: Me };
    return guardado.uid === uid ? guardado.me : undefined;
  } catch {
    return undefined;
  }
}

export function guardarMe(uid: string, me: Me): void {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify({ uid, me }));
  } catch {
    // Sin storage (modo privado): no pasa nada, la próxima vez espera a /me.
  }
}

export function borrarMe(): void {
  try {
    window.localStorage.removeItem(CLAVE);
  } catch {
    // Idem.
  }
}
