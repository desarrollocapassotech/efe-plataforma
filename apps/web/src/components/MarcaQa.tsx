import { FlaskConical } from 'lucide-react';
import { ES_QA } from '@/lib/secciones';

/**
 * Marca de "entorno de pruebas", solo en la web de QA (VITE_ENTORNO=qa, rama develop).
 * Una línea fina arriba de todo y una pestañita colgando al centro, debajo de la barra de
 * estado del celular. No recibe toques (pointer-events-none): no tapa botones.
 */
export function MarcaQa() {
  if (!ES_QA) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[env(safe-area-inset-top)]"
    >
      <div className="absolute inset-x-0 top-0 h-[calc(2px+env(safe-area-inset-top))] bg-warning" />
      <span className="flex items-center gap-1 rounded-b-md bg-warning px-2 pb-0.5 text-[10px] font-semibold uppercase leading-4 tracking-wider text-warning-foreground shadow-sm">
        <FlaskConical className="h-3 w-3" aria-hidden />
        Entorno de pruebas
      </span>
    </div>
  );
}
