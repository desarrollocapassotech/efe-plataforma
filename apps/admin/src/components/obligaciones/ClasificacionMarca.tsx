import type { ClasificacionEmisor } from '@efe/shared/schemas';
import {
  COLOR_CLASIFICACION,
  ETIQUETAS_CLASIFICACION_EMISOR,
  NOMBRE_CORTO_CLASIFICACION,
} from '@/lib/obligaciones';

/** Semáforo del emisor: un cuadradito de color y el nombre corto (o "Sin clasificar"). */
export const ClasificacionMarca = ({
  clasificacion,
  larga = false,
}: {
  clasificacion: ClasificacionEmisor | null;
  larga?: boolean;
}) =>
  clasificacion ? (
    <span
      className="inline-flex items-center gap-2"
      title={ETIQUETAS_CLASIFICACION_EMISOR[clasificacion]}
    >
      <span aria-hidden className={`h-2.5 w-2.5 shrink-0 ${COLOR_CLASIFICACION[clasificacion]}`} />
      {larga
        ? ETIQUETAS_CLASIFICACION_EMISOR[clasificacion]
        : NOMBRE_CORTO_CLASIFICACION[clasificacion]}
    </span>
  ) : (
    <span className="text-muted-foreground">Sin clasificar</span>
  );
