import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/**
 * Filtros de todas las listas del admin, como la captura que mandó Elías (28/12/2026): una fila
 * "Filtrar por:" con un botón desplegable por filtro. El botón muestra lo elegido y una X para
 * sacarlo. Cada cambio se aplica solo (regla de todo EFE: sin botón Buscar).
 */

export interface Opcion {
  valor: string;
  nombre: string;
}

export function BarraFiltros({
  children,
  hayFiltros,
  onLimpiar,
}: {
  children: ReactNode;
  hayFiltros: boolean;
  onLimpiar: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Filter className="h-4 w-4" aria-hidden />
        Filtrar por:
      </span>
      {children}
      {hayFiltros && (
        <Button type="button" variant="ghost" size="sm" className="h-9" onClick={onLimpiar}>
          Limpiar
        </Button>
      )}
    </div>
  );
}

/** Un botón de la barra con su panel. `valor` es lo que se muestra cuando el filtro está puesto. */
export function FiltroBoton({
  etiqueta,
  valor,
  onQuitar,
  children,
  ancho = 'w-64',
}: {
  etiqueta: string;
  valor: string | null;
  onQuitar: () => void;
  children: ReactNode;
  ancho?: string;
}) {
  return (
    <div className="flex items-center">
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition hover:bg-accent',
              valor ? 'border-primary bg-primary/10 pr-2 font-medium' : 'bg-card',
            )}
          >
            {etiqueta}
            {valor && <span className="max-w-40 truncate text-primary">: {valor}</span>}
            <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className={cn('space-y-3 p-3', ancho)}>
          {children}
        </PopoverContent>
      </Popover>
      {valor && (
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar filtro ${etiqueta}`}
          className="-ml-1 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/** Lista de opciones excluyentes; tocar la elegida la suelta. */
export function ListaOpciones({
  opciones,
  valor,
  onElegir,
  buscar,
}: {
  opciones: Opcion[];
  valor: string | null;
  onElegir: (v: string | null) => void;
  buscar?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const visibles = opciones.filter((o) => o.nombre.toLowerCase().includes(texto.toLowerCase()));
  return (
    <div className="space-y-2">
      {buscar && (
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar"
          className="h-8"
          autoFocus
        />
      )}
      <ul className="max-h-64 space-y-0.5 overflow-y-auto">
        {visibles.map((o) => (
          <li key={o.valor}>
            <button
              type="button"
              onClick={() => onElegir(o.valor === valor ? null : o.valor)}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
            >
              <span className="truncate">{o.nombre}</span>
              {o.valor === valor && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </button>
          </li>
        ))}
        {visibles.length === 0 && (
          <li className="px-2 py-1.5 text-sm text-muted-foreground">Sin resultados</li>
        )}
      </ul>
    </div>
  );
}

/** Texto libre (buscar por nombre, ticker, email…). */
export function FiltroTexto({
  etiqueta,
  valor,
  onCambiar,
  placeholder,
}: {
  etiqueta: string;
  valor: string;
  onCambiar: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <FiltroBoton etiqueta={etiqueta} valor={valor.trim() || null} onQuitar={() => onCambiar('')}>
      <Input
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
        placeholder={placeholder}
        className="h-8"
        aria-label={etiqueta}
        autoFocus
      />
    </FiltroBoton>
  );
}

/**
 * Varias opciones a la vez, con tildes (pedido de Elías, 28/12/2026). Sin nada tildado no filtra.
 * El botón muestra la opción elegida o "N elegidas", y la X las saca todas.
 */
export function FiltroOpciones({
  etiqueta,
  valores,
  opciones,
  onCambiar,
  buscar,
  ancho,
}: {
  etiqueta: string;
  valores: readonly string[];
  opciones: Opcion[];
  onCambiar: (v: string[]) => void;
  buscar?: boolean;
  ancho?: string;
}) {
  return (
    <FiltroBoton
      etiqueta={etiqueta}
      valor={textoElegidas(opciones, valores)}
      onQuitar={() => onCambiar([])}
      ancho={ancho ?? (buscar ? 'w-64' : 'w-52')}
    >
      <ListaVarias opciones={opciones} valores={valores} onCambiar={onCambiar} buscar={buscar} />
    </FiltroBoton>
  );
}

/** Lo que muestra el botón: el nombre si hay una, "N elegidas" si hay más, null si ninguna. */
export function textoElegidas(opciones: Opcion[], valores: readonly string[]): string | null {
  if (valores.length === 0) return null;
  if (valores.length === 1) {
    return opciones.find((o) => o.valor === valores[0])?.nombre ?? valores[0]!;
  }
  return `${valores.length} elegidas`;
}

/** Si el valor pasa el filtro: sin nada elegido pasa todo. */
export const entreElegidas = (valores: readonly string[], valor: string | null | undefined) =>
  valores.length === 0 || (valor != null && valores.includes(valor));

/** Lista con tildes; tocar una opción la suma o la saca. */
export function ListaVarias({
  opciones,
  valores,
  onCambiar,
  buscar,
}: {
  opciones: Opcion[];
  valores: readonly string[];
  onCambiar: (v: string[]) => void;
  buscar?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const visibles = opciones.filter((o) => o.nombre.toLowerCase().includes(texto.toLowerCase()));
  const alternar = (v: string) =>
    onCambiar(valores.includes(v) ? valores.filter((x) => x !== v) : [...valores, v]);
  return (
    <div className="space-y-2">
      {buscar && (
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar"
          className="h-8"
          autoFocus
        />
      )}
      <ul className="max-h-64 space-y-0.5 overflow-y-auto">
        {visibles.map((o) => {
          const tildada = valores.includes(o.valor);
          return (
            <li key={o.valor}>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={tildada}
                onClick={() => alternar(o.valor)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                    tildada ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                  )}
                  aria-hidden
                >
                  {tildada && <Check className="h-3 w-3" />}
                </span>
                <span className="truncate">{o.nombre}</span>
              </button>
            </li>
          );
        })}
        {visibles.length === 0 && (
          <li className="px-2 py-1.5 text-sm text-muted-foreground">Sin resultados</li>
        )}
      </ul>
      {valores.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 w-full text-xs"
          onClick={() => onCambiar([])}
        >
          Quitar todas
        </Button>
      )}
    </div>
  );
}

/**
 * Una sola opción, para los filtros donde elegir varias no tiene sentido (ej. "Últimos 7 días" ya
 * incluye a "Últimos 30"). `porDefecto` es el valor que significa "sin filtro".
 */
export function FiltroUnaOpcion({
  etiqueta,
  valor,
  porDefecto,
  opciones,
  onCambiar,
  buscar,
  ancho,
}: {
  etiqueta: string;
  valor: string;
  porDefecto: string;
  opciones: Opcion[];
  onCambiar: (v: string) => void;
  buscar?: boolean;
  ancho?: string;
}) {
  const sinDefecto = opciones.filter((o) => o.valor !== porDefecto);
  const elegido = valor === porDefecto ? null : valor;
  return (
    <FiltroBoton
      etiqueta={etiqueta}
      valor={
        elegido === null ? null : (opciones.find((o) => o.valor === elegido)?.nombre ?? elegido)
      }
      onQuitar={() => onCambiar(porDefecto)}
      ancho={ancho ?? (buscar ? 'w-64' : 'w-52')}
    >
      <ListaOpciones
        opciones={sinDefecto}
        valor={elegido}
        onElegir={(v) => onCambiar(v ?? porDefecto)}
        buscar={buscar}
      />
    </FiltroBoton>
  );
}

export type Rango = { desde: string; hasta: string };
export const SIN_RANGO: Rango = Object.freeze({ desde: '', hasta: '' });

export const textoRango = (r: Rango, sufijo = '') => {
  const d = r.desde.trim();
  const h = r.hasta.trim();
  if (d && h) return `${d} a ${h}${sufijo}`;
  if (d) return `desde ${d}${sufijo}`;
  if (h) return `hasta ${h}${sufijo}`;
  return null;
};

/** Desde / hasta: números (con unidad) o fechas (`tipo="date"`). */
export function FiltroRango({
  etiqueta,
  rango,
  onCambiar,
  unidad,
  tipo = 'numero',
  atajos,
  sufijo = '',
  formatear,
}: {
  etiqueta: string;
  rango: Rango;
  onCambiar: (r: Rango) => void;
  unidad?: string;
  tipo?: 'numero' | 'fecha';
  atajos?: { nombre: string; rango: Rango }[];
  sufijo?: string;
  /** Cómo mostrar cada extremo en el botón (ej. fecha corta). */
  formatear?: (v: string) => string;
}) {
  const visible = formatear
    ? { desde: rango.desde && formatear(rango.desde), hasta: rango.hasta && formatear(rango.hasta) }
    : rango;
  const campo = (lado: 'desde' | 'hasta') => (
    <div className="space-y-1">
      <Label className="text-xs">
        {lado === 'desde' ? 'Desde' : 'Hasta'}
        {unidad ? ` (${unidad})` : ''}
      </Label>
      <Input
        type={tipo === 'fecha' ? 'date' : 'text'}
        inputMode={tipo === 'fecha' ? undefined : 'decimal'}
        value={rango[lado]}
        onChange={(e) => onCambiar({ ...rango, [lado]: e.target.value })}
        className="h-8"
        aria-label={`${etiqueta} ${lado}`}
      />
    </div>
  );
  return (
    <FiltroBoton
      etiqueta={etiqueta}
      valor={textoRango(visible, sufijo)}
      onQuitar={() => onCambiar(SIN_RANGO)}
      ancho={tipo === 'fecha' ? 'w-80' : 'w-64'}
    >
      {atajos && (
        <div className="flex flex-wrap gap-1.5">
          {atajos.map((a) => (
            <Button
              key={a.nombre}
              type="button"
              size="sm"
              variant="outline"
              className="h-7 rounded-full text-xs"
              onClick={() => onCambiar(a.rango)}
            >
              {a.nombre}
            </Button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {campo('desde')}
        {campo('hasta')}
      </div>
    </FiltroBoton>
  );
}

/**
 * Barra de filtros que queda fija arriba al bajar por la lista. Avisa su alto en
 * --alto-filtros para que los encabezados de la tabla queden fijos justo debajo.
 */
export const FiltrosFijos = ({
  children,
  arriba,
  acciones,
}: {
  children: ReactNode;
  /** Algo chico que va en la misma barra, arriba de los filtros. */
  arriba?: ReactNode;
  /** Botones de la lista (ej. "Nuevo emisor"): a la derecha de los filtros, en la misma barra. */
  acciones?: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const raiz = document.documentElement;
    const medir = () => raiz.style.setProperty('--alto-filtros', `${el.offsetHeight}px`);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => {
      obs.disconnect();
      raiz.style.removeProperty('--alto-filtros');
    };
  }, []);
  return (
    <div
      ref={ref}
      className="sticky top-[58px] z-20 -mx-3 bg-background/95 px-3 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0"
    >
      <div className="space-y-2 rounded-lg border bg-card p-3">
        {arriba}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">{children}</div>
          {acciones && <div className="flex shrink-0 flex-wrap gap-2">{acciones}</div>}
        </div>
      </div>
    </div>
  );
};
