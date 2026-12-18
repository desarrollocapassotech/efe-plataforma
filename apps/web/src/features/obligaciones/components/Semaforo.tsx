import { ETIQUETAS_CLASIFICACION_EMISOR, type ClasificacionEmisor } from '@efe/shared/schemas';
import { cn } from '@/lib/utils';
import { COLOR_SEMAFORO, NOMBRE_SEMAFORO } from '../formato';

/** Punto de color del emisor, con el nombre corto o la descripción larga. */
export function Semaforo({
  clasificacion,
  largo,
  className,
}: {
  clasificacion: ClasificacionEmisor | null;
  largo?: boolean;
  className?: string;
}) {
  if (!clasificacion) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-muted-foreground', className)}>
        <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-muted-foreground" />
        Sin clasificar
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span
        className={cn('h-2.5 w-2.5 shrink-0 rounded-full', COLOR_SEMAFORO[clasificacion])}
        aria-hidden
      />
      {largo
        ? `${NOMBRE_SEMAFORO[clasificacion]}: ${ETIQUETAS_CLASIFICACION_EMISOR[clasificacion].toLowerCase()}`
        : NOMBRE_SEMAFORO[clasificacion]}
    </span>
  );
}
