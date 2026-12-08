import { CheckCircle2, Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { forwardRef, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface CampoProps extends ComponentProps<'input'> {
  etiqueta: string;
  error?: string;
  /** Ícono a la izquierda del campo. */
  icono?: LucideIcon;
  /** Muestra un tilde verde (ej. "las contraseñas coinciden"). */
  ok?: boolean;
  /** Algo debajo del campo (ej. el medidor de la contraseña). */
  extra?: ReactNode;
}

/**
 * Label + input + mensaje de error, accesible (aria-invalid / aria-describedby). Con ícono,
 * brillo dorado al enfocar, tilde de "ok" y el error que entra con un pequeño movimiento.
 */
export const Campo = forwardRef<HTMLInputElement, CampoProps>(
  ({ etiqueta, error, type, icono: Icono, ok, extra, className, placeholder, ...props }, ref) => {
    const id = useId();
    const idError = `${id}-error`;
    const [ver, setVer] = useState(false);
    const esPassword = type === 'password';

    return (
      <div className="space-y-1.5">
        {/* En pantallas bajas la etiqueta queda solo para lectores de pantalla y el
            placeholder hace de título (así el formulario entra sin scroll). */}
        <Label
          htmlFor={id}
          className="[@media(max-height:660px)]:sr-only [@media(max-height:760px)_and_(max-width:1023px)]:sr-only"
        >
          {etiqueta}
        </Label>
        <div className="group relative">
          {Icono && (
            <Icono
              className={cn(
                'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-gold',
                error && 'text-destructive',
              )}
              aria-hidden
            />
          )}
          <Input
            id={id}
            ref={ref}
            type={esPassword && ver ? 'text' : type}
            placeholder={placeholder ?? etiqueta}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? idError : undefined}
            className={cn(
              'h-11 rounded-xl transition-shadow minimo:h-10 focus-visible:border-gold focus-visible:shadow-[0_0_0_4px_hsl(var(--gold-light)/0.35)] focus-visible:ring-0 focus-visible:ring-offset-0',
              Icono && 'pl-10',
              esPassword ? (ok ? 'pr-20' : 'pr-11') : ok && 'pr-11',
              className,
            )}
            {...props}
          />
          {ok && !error && (
            <CheckCircle2
              className={cn(
                'auth-pop absolute top-1/2 h-5 w-5 -translate-y-1/2 text-success',
                esPassword ? 'right-11' : 'right-3.5',
              )}
              aria-hidden
            />
          )}
          {esPassword && (
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition hover:text-foreground active:scale-90"
              aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
        </div>
        {extra}
        {error && (
          <p
            id={idError}
            className="text-sm text-destructive duration-300 animate-in fade-in slide-in-from-top-1"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);
Campo.displayName = 'Campo';
