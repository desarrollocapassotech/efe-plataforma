import type { Categoria } from '@efe/shared/schemas';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Panel, PieFijo } from '@/components/ui/panel';
import { useAplicarSolo } from '@/lib/useAplicarSolo';
import type { FiltrosLista, TipoFiltro } from '../filtros';
import { GrillaCategorias, Segmentado } from './Selectores';

const OPCIONES: { valor: TipoFiltro | 'TODO'; nombre: string }[] = [
  { valor: 'TODO', nombre: 'Todo' },
  { valor: 'GASTO', nombre: 'Egresos' },
  { valor: 'INGRESO', nombre: 'Ingresos' },
];

interface FiltrosPanelProps {
  abierto: boolean;
  onCerrar: () => void;
  filtros: FiltrosLista;
  categorias: Categoria[];
  onAplicar: (filtros: FiltrosLista) => void;
}

export function FiltrosPanel({ abierto, onCerrar, ...props }: FiltrosPanelProps) {
  return (
    <Panel abierto={abierto} onAbiertoChange={(a) => !a && onCerrar()} titulo="Filtrar">
      {abierto && <Formulario {...props} onCerrar={onCerrar} />}
    </Panel>
  );
}

function Formulario({
  filtros,
  categorias,
  onAplicar,
  onCerrar,
}: Omit<FiltrosPanelProps, 'abierto'>) {
  const [borrador, setBorrador] = useState(filtros);
  // Se aplica solo mientras se elige (regla de todo EFE): la lista de atrás se
  // actualiza al toque y el texto espera a que se deje de tipear.
  useAplicarSolo(borrador, filtros, onAplicar, ['q']);
  const tipoCategorias = borrador.tipo === 'INGRESO' ? 'INGRESO' : 'GASTO';

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onAplicar(borrador);
        onCerrar();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="filtro-buscar">Buscar en las notas</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="filtro-buscar"
            type="search"
            className="pl-9"
            value={borrador.q ?? ''}
            onChange={(e) => setBorrador((b) => ({ ...b, q: e.target.value || undefined }))}
            placeholder="Ej. supermercado"
            maxLength={100}
          />
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Qué mostrar</h3>
        <Segmentado
          etiqueta="Qué mostrar"
          opciones={OPCIONES}
          valor={borrador.tipo ?? 'TODO'}
          onChange={(v) =>
            setBorrador((b) => ({
              ...b,
              tipo: v === 'TODO' ? undefined : v,
              // La categoría es de un tipo: si cambia el tipo, se suelta.
              categoriaId: undefined,
            }))
          }
        />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">
          Categoría{' '}
          {borrador.tipo ? '' : <span className="text-muted-foreground">(de egresos)</span>}
        </h3>
        <GrillaCategorias
          categorias={categorias.filter((c) => c.tipo === tipoCategorias)}
          valor={borrador.categoriaId ?? null}
          onChange={(id) => setBorrador((b) => ({ ...b, categoriaId: id ?? undefined }))}
        />
      </section>

      <PieFijo className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={() => setBorrador({ mes: filtros.mes })}
        >
          Limpiar
        </Button>
        <Button type="submit" className="flex-1">
          Listo
        </Button>
      </PieFijo>
    </form>
  );
}
