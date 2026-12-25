import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';

export interface Opcion<T extends string> {
  valor: T;
  nombre: string;
}

export interface GrupoFiltro {
  /** Clave del filtro en la URL (ej. "pago"). */
  clave: string;
  titulo: ReactNode;
  /** Nombre accesible del grupo (sin la ayuda). */
  etiqueta: string;
  opciones: Opcion<string>[];
  valor: string;
  porDefecto: string;
}

/** Opciones excluyentes como botones grandes que bajan de línea (nada de scroll de costado). */
function Opciones({ grupo, onCambiar }: { grupo: GrupoFiltro; onCambiar: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={grupo.etiqueta} className="flex flex-wrap gap-2">
      {grupo.opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === grupo.valor}
          onClick={() => onCambiar(o.valor)}
          className={cn(
            'min-h-10 rounded-full border px-4 text-sm transition',
            o.valor === grupo.valor
              ? 'border-primary bg-primary text-primary-foreground'
              : 'bg-card hover:bg-accent',
          )}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}

/**
 * Filtros y orden de las ONs en una hoja que sube desde abajo. Cada toque se aplica al
 * instante sobre la lista (regla de todo EFE: sin botón Buscar); "Ver N ONs" solo cierra.
 */
export function FiltrosONs({
  abierto,
  onCerrar,
  grupos,
  cantidad,
  onCambiar,
  onLimpiar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  grupos: GrupoFiltro[];
  cantidad: number;
  onCambiar: (clave: string, valor: string, porDefecto: string) => void;
  onLimpiar: () => void;
}) {
  return (
    <Panel
      abierto={abierto}
      onAbiertoChange={(a) => !a && onCerrar()}
      titulo="Filtrar y ordenar"
      pie={
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={onLimpiar}>
            Limpiar
          </Button>
          <Button type="button" className="flex-1" onClick={onCerrar}>
            {cantidad === 0 ? 'Cerrar' : `Ver ${cantidad} ${cantidad === 1 ? 'ON' : 'ONs'}`}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {grupos.map((g) => (
          <section key={g.clave} className="space-y-2">
            <h3 className="text-sm font-medium">{g.titulo}</h3>
            <Opciones grupo={g} onCambiar={(v) => onCambiar(g.clave, v, g.porDefecto)} />
          </section>
        ))}
      </div>
    </Panel>
  );
}
