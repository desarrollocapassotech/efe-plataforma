import type { ReactNode } from 'react';

/**
 * Aviso de error dentro de un formulario (borde izquierdo + fondo suave, como en el admin).
 * Tiembla al aparecer: para que tiemble de nuevo en cada intento, cambiarle la `key`.
 */
export function AlertaError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="auth-temblar rounded-md border-l-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-foreground"
    >
      {children}
    </div>
  );
}

export function AlertaExito({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="auth-pop rounded-md border-l-2 border-success bg-success/10 px-3 py-2 text-sm text-foreground"
    >
      {children}
    </div>
  );
}
