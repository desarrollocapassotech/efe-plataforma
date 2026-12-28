import {
  Calculator,
  CalendarDays,
  ChartScatter,
  CircleHelp,
  FileText,
  Lock,
  type LucideIcon,
  Scale,
  TrafficCone,
} from 'lucide-react';
import { useState } from 'react';
import { AvisoLegal, Parrafos, TextoAyuda } from '@/components/Ayuda';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';
import { TERMINOS, type TerminoId } from '../glosario';

export function AvisoNoRecomendacion() {
  return (
    <AvisoLegal extra="Antes de invertir, mirá que el plazo y el riesgo vayan con lo que necesitás." />
  );
}

const INCLUYE: { icono: LucideIcon; texto: string }[] = [
  { icono: FileText, texto: 'Ficha de cada ON' },
  { icono: Calculator, texto: 'Calculadora' },
  { icono: Scale, texto: 'Comparar' },
  { icono: ChartScatter, texto: 'Gráfico' },
  { icono: CalendarDays, texto: 'Cuándo pagan' },
  { icono: TrafficCone, texto: 'Semáforo EFE' },
];

/** Lo que ve quien no tiene el analizador en su plan. */
export function AvisoPremium() {
  return (
    <div className="space-y-3 rounded-xl border bg-gold/10 p-4">
      <p className="flex items-center gap-2 font-medium">
        <Lock className="h-5 w-5 shrink-0" aria-hidden />
        Es del plan Premium
      </p>
      <ul className="flex flex-wrap gap-2" aria-label="Qué incluye">
        {INCLUYE.map(({ icono: Icono, texto }) => (
          <li
            key={texto}
            className="flex h-8 items-center gap-1.5 rounded-full bg-card px-3 text-sm"
          >
            <Icono className="h-4 w-4 text-primary" aria-hidden />
            {texto}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Una alerta de una línea (ej. "Rinde mucho para ser en dólares") que se toca para leer la
 * explicación. Reemplaza los párrafos de consejos fijos.
 */
export function FilaAyuda({
  icono: Icono,
  texto,
  id,
  tono = 'info',
}: {
  icono: LucideIcon;
  texto: string;
  id: TerminoId;
  tono?: 'info' | 'alerta';
}) {
  const [abierto, setAbierto] = useState(false);
  const termino = TERMINOS[id];
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={cn(
          'flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 text-left text-sm font-medium transition hover:bg-accent',
          tono === 'alerta' ? 'border-warning/40 bg-warning/10' : 'bg-primary/5',
        )}
      >
        <Icono
          className={cn('h-4 w-4 shrink-0', tono === 'alerta' ? 'text-warning' : 'text-primary')}
          aria-hidden
        />
        <span className="min-w-0 flex-1">{texto}</span>
        <CircleHelp className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo={termino.titulo}>
        <TextoAyuda>
          <Parrafos textos={termino.texto} />
        </TextoAyuda>
      </Panel>
    </>
  );
}
