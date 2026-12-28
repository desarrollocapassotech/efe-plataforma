import { CircleHelp } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Parrafos } from '@/components/Ayuda';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';
import { TERMINOS, type TerminoId } from '../glosario';

/**
 * Un término con su explicación a un toque: el texto y un signo de pregunta que abren un
 * panel corto. Para que se entienda lo que se mira sin salir del analizador.
 */
export function Termino({
  id,
  children,
  className,
}: {
  id: TerminoId;
  children?: ReactNode;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const termino = TERMINOS[id];
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={cn(
          'inline-flex items-center gap-1 rounded-sm text-left underline decoration-dotted decoration-muted-foreground/60 underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          className,
        )}
        aria-label={children ? undefined : `Qué es: ${termino.titulo}`}
      >
        {children}
        <CircleHelp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo={termino.titulo}>
        <div className="space-y-3 text-base leading-relaxed text-muted-foreground">
          {termino.texto.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </Panel>
    </>
  );
}

/** La ayuda de la página (el "?" del encabezado) armada con un término del glosario. */
export function ayudaDe(id: TerminoId) {
  const termino = TERMINOS[id];
  return { titulo: termino.titulo, texto: <Parrafos textos={termino.texto} /> };
}
