import { CircleHelp, Info } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';

interface AyudaProps {
  /** Título del panel que se abre. También nombra el botón para el lector de pantalla. */
  titulo: string;
  /** La explicación: párrafos sueltos o lo que haga falta. */
  children: ReactNode;
  /** "grande" para el encabezado de una página (área de toque de 40 px). */
  tamano?: 'normal' | 'grande';
  /** Si viene, el botón es un texto (ej. "Qué supone") con el signo de pregunta al lado. */
  boton?: string;
  className?: string;
}

/**
 * Signo de pregunta que abre la explicación en un panel (hoja inferior en el celular). Regla de
 * toda la web de EFE: nada de texto explicativo fijo en pantalla; la ayuda queda a un toque para
 * quien la quiera, como en Faktia.
 */
export function Ayuda({ titulo, children, tamano = 'normal', boton, className }: AyudaProps) {
  const [abierto, setAbierto] = useState(false);
  const panel = (
    <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo={titulo}>
      <TextoAyuda>{children}</TextoAyuda>
    </Panel>
  );
  if (boton) {
    return (
      <>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className={cn(
            'inline-flex min-h-10 items-center gap-1 text-sm font-medium text-primary',
            className,
          )}
        >
          {boton}
          <CircleHelp className="h-3.5 w-3.5" aria-hidden />
        </button>
        {panel}
      </>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAbierto(true);
        }}
        aria-label={`Ayuda: ${titulo}`}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          tamano === 'grande' ? 'h-10 w-10' : 'relative -m-1.5 h-8 w-8',
          className,
        )}
      >
        <CircleHelp className={tamano === 'grande' ? 'h-5 w-5' : 'h-4 w-4'} aria-hidden />
      </button>
      {panel}
    </>
  );
}

/** Estilo del texto dentro de un panel de ayuda. */
export function TextoAyuda({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-3 text-base leading-relaxed text-muted-foreground">{children}</div>
  );
}

/** Varios párrafos de texto plano (los glosarios guardan las ayudas así). */
export function Parrafos({ textos }: { textos: readonly string[] }) {
  return (
    <>
      {textos.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </>
  );
}

/**
 * Aviso legal compacto: una sola línea que se toca para leer el texto completo. Se usa en todo
 * lo que muestra información de mercado (ONs, informes).
 */
export function AvisoLegal({ extra }: { extra?: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex min-h-10 items-center gap-1.5 rounded-md text-xs text-muted-foreground transition hover:text-foreground"
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
        No es una recomendación de inversión
        <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden />
      </button>
      <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo="Información general">
        <TextoAyuda>
          <p>
            Es información general: no es una recomendación de inversión ni asesoramiento
            personalizado.
          </p>
          {extra && <p>{extra}</p>}
        </TextoAyuda>
      </Panel>
    </>
  );
}
