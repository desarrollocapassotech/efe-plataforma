import { ArrowRight, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** Botón de envío de las pantallas de acceso: grande, con brillo al pasar y flecha que avanza. */
export function BotonPrincipal({
  children,
  cargando,
  disabled,
}: {
  children: ReactNode;
  cargando: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      type="submit"
      className="auth-boton group h-11 w-full minimo:h-10 rounded-xl text-base shadow-lg shadow-primary/25"
      disabled={disabled || cargando}
    >
      {cargando && <Loader2 className="animate-spin" />}
      {children}
      {!cargando && (
        <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />
      )}
    </Button>
  );
}
