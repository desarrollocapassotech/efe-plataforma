import { DestacadoEsqueleto, Esqueleto } from '@/components/Estados';
import { EsqueletoIndicadores } from '@/features/indicadores/components/WidgetIndicadores';

/** Una tarjeta de Inicio en carga: título y algunas filas. */
function SeccionEsqueleto({ filas, conBarra }: { filas: number; conBarra?: boolean }) {
  return (
    <div className="space-y-3 rounded-xl border bg-card px-5 py-4">
      <div className="flex items-center justify-between">
        <Esqueleto className="h-4 w-32" />
        <Esqueleto className="h-3.5 w-14" />
      </div>
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-1">
          <Esqueleto className="h-9 w-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex justify-between gap-3">
              <Esqueleto className={i % 2 ? 'h-3.5 w-1/4' : 'h-3.5 w-1/3'} />
              <Esqueleto className="h-3.5 w-16" />
            </div>
            {conBarra && <Esqueleto className="h-1.5 w-full rounded-full" />}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Inicio mientras llegan los datos: la misma disposición de bloques, en gris. Cuando todo
 * está, se reemplaza de una vez (en cascada suave) en lugar de ir apareciendo de a uno.
 */
export function EsqueletoInicio() {
  return (
    <div className="efe-esqueleto-grupo space-y-5 lg:space-y-6" role="status" aria-live="polite">
      <span className="sr-only">Cargando…</span>
      <DestacadoEsqueleto />
      <SeccionEsqueleto filas={4} conBarra />
      <SeccionEsqueleto filas={1} />
      <SeccionEsqueleto filas={2} conBarra />
      <EsqueletoIndicadores />
    </div>
  );
}
