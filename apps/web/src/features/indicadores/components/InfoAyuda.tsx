import { Info } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '@/components/ui/panel';
import { AYUDAS, type ClaveAyuda } from '../ayudas';

/**
 * Ícono de información al lado de un dato económico: al tocarlo explica qué es. Usa el
 * Panel (hoja inferior en el celular, diálogo en desktop) para que se lea bien en cualquier
 * tamaño de pantalla.
 */
export function InfoAyuda({ clave }: { clave: ClaveAyuda }) {
  const [abierto, setAbierto] = useState(false);
  const ayuda = AYUDAS[clave];
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAbierto(true);
        }}
        aria-label={`Qué es ${ayuda.titulo}`}
        className="-m-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Info className="h-3.5 w-3.5" aria-hidden />
      </button>
      <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo={ayuda.titulo}>
        <p className="text-sm leading-relaxed text-muted-foreground">{ayuda.texto}</p>
      </Panel>
    </>
  );
}
