import { cn } from '@/lib/utils';
import { fuerzaClave, NOMBRE_FUERZA } from '../fuerza-clave';

const COLOR = ['bg-muted', 'bg-destructive', 'bg-warning', 'bg-gold-light', 'bg-success'] as const;

/** Cuatro barritas que se van llenando y cambian de color según la fuerza de la contraseña. */
export function MedidorClave({ clave }: { clave: string }) {
  const fuerza = fuerzaClave(clave);
  if (fuerza === 0) return null;
  return (
    <div className="flex items-center gap-2 duration-300 animate-in fade-in" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span
              className={cn(
                'block h-full rounded-full transition-all duration-500 ease-out',
                n <= fuerza ? cn('w-full', COLOR[fuerza]) : 'w-0',
              )}
            />
          </span>
        ))}
      </div>
      <p className="shrink-0 text-xs font-medium">
        <span className="sr-only">Contraseña: </span>
        {NOMBRE_FUERZA[fuerza]}
      </p>
    </div>
  );
}
