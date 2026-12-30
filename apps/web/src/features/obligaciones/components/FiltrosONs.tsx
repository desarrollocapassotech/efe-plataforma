import { useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';

/** Cuántas opciones se ven en un grupo con buscador cuando no se escribió nada. */
const PRIMERAS_SIN_BUSCAR = 4;

export interface Opcion<T extends string> {
  valor: T;
  nombre: string;
}

interface GrupoBase {
  /** Clave del filtro en la URL (ej. "ley"). */
  clave: string;
  titulo: ReactNode;
  /** Nombre accesible del grupo (sin la ayuda). */
  etiqueta: string;
}

/** Desde / hasta, como los filtros de rango del admin. En la URL va "desde~hasta". */
export interface GrupoRango extends GrupoBase {
  tipo: 'rango';
  desde: string;
  hasta: string;
  /** Unidad que se muestra en los campos (ej. "%", "año"). */
  unidad: string;
  atajos?: { nombre: string; desde: string; hasta: string }[];
}

export type GrupoFiltro = GrupoOpciones | GrupoRango;

export interface GrupoOpciones extends GrupoBase {
  tipo?: 'opciones';
  opciones: Opcion<string>[];
  valor: string;
  porDefecto: string;
  /** Con muchas opciones (ej. emisoras), un buscador arriba. */
  buscar?: boolean;
  /**
   * Si está, el grupo deja tildar varias opciones (pedido de Elías, 28/12/2026): son las elegidas,
   * y la opción `porDefecto` ("Todas") las saca.
   */
  valores?: string[];
}

/**
 * Opciones como botones grandes que bajan de línea (nada de scroll de costado). Con `valores` se
 * pueden tildar varias; si no, son excluyentes.
 */
function Opciones({ grupo, onCambiar }: { grupo: GrupoOpciones; onCambiar: (v: string) => void }) {
  const [texto, setTexto] = useState('');
  const varias = grupo.valores;
  const marcada = (v: string) =>
    varias
      ? v === grupo.porDefecto
        ? varias.length === 0
        : varias.includes(v)
      : v === grupo.valor;
  const tocar = (v: string) => {
    if (!varias) return onCambiar(v);
    if (v === grupo.porDefecto) return onCambiar(grupo.porDefecto);
    const nuevas = varias.includes(v) ? varias.filter((x) => x !== v) : [...varias, v];
    onCambiar(nuevas.length ? nuevas.join(',') : grupo.porDefecto);
  };
  const buscado = texto.trim().toLowerCase();
  // Con buscador y sin nada escrito, solo las primeras 4 (Elías, 30/12/2026), además de "Todas"
  // y de las ya elegidas.
  const visibles = buscado
    ? grupo.opciones.filter((o) => marcada(o.valor) || o.nombre.toLowerCase().includes(buscado))
    : grupo.buscar
      ? grupo.opciones.filter(
          (o, i) => o.valor === grupo.porDefecto || i <= PRIMERAS_SIN_BUSCAR || marcada(o.valor),
        )
      : grupo.opciones;
  return (
    <div className="space-y-2">
      {grupo.buscar && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar"
            aria-label={`Buscar ${grupo.etiqueta.toLowerCase()}`}
            className="h-10 pl-9"
          />
        </div>
      )}
      <div
        role={varias ? 'group' : 'radiogroup'}
        aria-label={grupo.etiqueta}
        className="flex flex-wrap gap-2"
      >
        {visibles.map((o) => (
          <button
            key={o.valor}
            type="button"
            role={varias ? 'checkbox' : 'radio'}
            aria-checked={marcada(o.valor)}
            onClick={() => tocar(o.valor)}
            className={cn(
              'min-h-10 rounded-full border px-4 text-sm transition',
              marcada(o.valor)
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card hover:bg-accent',
            )}
          >
            {o.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Dos campos, desde y hasta, y atajos opcionales (ej. "Baja" para paridad). */
function Rango({ grupo, onCambiar }: { grupo: GrupoRango; onCambiar: (v: string) => void }) {
  const poner = (desde: string, hasta: string) =>
    onCambiar(desde.trim() || hasta.trim() ? `${desde}~${hasta}` : '');
  const campo = (lado: 'desde' | 'hasta') => (
    <label className="min-w-0 flex-1 space-y-1">
      <span className="text-xs text-muted-foreground">
        {lado === 'desde' ? 'Desde' : 'Hasta'} ({grupo.unidad})
      </span>
      <Input
        inputMode="decimal"
        value={grupo[lado]}
        onChange={(e) =>
          lado === 'desde' ? poner(e.target.value, grupo.hasta) : poner(grupo.desde, e.target.value)
        }
        aria-label={`${grupo.etiqueta} ${lado}`}
        className="h-11"
      />
    </label>
  );
  return (
    <div className="space-y-2" role="group" aria-label={grupo.etiqueta}>
      {grupo.atajos && (
        <div className="flex flex-wrap gap-2">
          {grupo.atajos.map((a) => {
            const activo = grupo.desde === a.desde && grupo.hasta === a.hasta;
            return (
              <button
                key={a.nombre}
                type="button"
                aria-pressed={activo}
                onClick={() => (activo ? poner('', '') : poner(a.desde, a.hasta))}
                className={cn(
                  'min-h-10 rounded-full border px-4 text-sm transition',
                  activo
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card hover:bg-accent',
                )}
              >
                {a.nombre}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex gap-2">
        {campo('desde')}
        {campo('hasta')}
      </div>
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
      ancho="amplio"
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
            {g.tipo === 'rango' ? (
              <Rango grupo={g} onCambiar={(v) => onCambiar(g.clave, v, '')} />
            ) : (
              <Opciones grupo={g} onCambiar={(v) => onCambiar(g.clave, v, g.porDefecto)} />
            )}
          </section>
        ))}
      </div>
    </Panel>
  );
}
