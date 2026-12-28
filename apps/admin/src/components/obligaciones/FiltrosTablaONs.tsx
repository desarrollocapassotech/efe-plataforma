import { useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Filter, X } from 'lucide-react';
import type { LeyON } from '@efe/shared/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/**
 * Barra de filtros del listado de ONs del admin, como la de la captura de Elías (28/12/2026):
 * una fila de botones desplegables. Cada cambio se aplica al instante (sin botón Buscar).
 */

export type Rango = { desde: string; hasta: string };
export type EstadoFiltroON =
  'todas' | 'publicadas' | 'borradores' | 'vencidas' | 'sinPrecio' | 'monitor' | 'revisar';

export interface FiltrosON {
  ticker: string;
  emisor: string | null;
  sector: string | null;
  ley: LeyON | null;
  interes: Rango;
  tir: Rango;
  paridad: Rango;
  /** Años de vencimiento, ej. 2027 a 2030. */
  vencimiento: Rango;
  estado: EstadoFiltroON;
}

const SIN_RANGO: Rango = { desde: '', hasta: '' };
export const SIN_FILTROS_ON: FiltrosON = {
  ticker: '',
  emisor: null,
  sector: null,
  ley: null,
  interes: SIN_RANGO,
  tir: SIN_RANGO,
  paridad: SIN_RANGO,
  vencimiento: SIN_RANGO,
  estado: 'todas',
};

export const NOMBRE_ESTADO_ON: Record<EstadoFiltroON, string> = {
  todas: 'Todas',
  publicadas: 'Publicadas',
  borradores: 'Borradores',
  vencidas: 'Vencidas',
  sinPrecio: 'Sin precio de hoy',
  monitor: 'En el monitor',
  revisar: 'Para revisar',
};

const NOMBRE_LEY: Record<LeyON, string> = {
  ARGENTINA: 'Argentina',
  NUEVA_YORK: 'Nueva York',
  OTRA: 'Otra',
};

/** "8,5" o "8.5" → 8.5; vacío o inválido → null. Solo para filtrar, no es un monto. */
export const numeroDe = (texto: string): number | null => {
  const t = texto.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Si el valor entra en el rango (sin valor, no entra si el rango está puesto). */
export function enRango(valor: number | null, rango: Rango): boolean {
  const desde = numeroDe(rango.desde);
  const hasta = numeroDe(rango.hasta);
  if (desde === null && hasta === null) return true;
  if (valor === null) return false;
  return (desde === null || valor >= desde) && (hasta === null || valor <= hasta);
}

const textoRango = (r: Rango, sufijo = '') => {
  const d = r.desde.trim();
  const h = r.hasta.trim();
  if (d && h) return `${d} a ${h}${sufijo}`;
  if (d) return `desde ${d}${sufijo}`;
  if (h) return `hasta ${h}${sufijo}`;
  return null;
};

function BotonFiltro({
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

function Lista({
  opciones,
  valor,
  onElegir,
  buscar,
}: {
  opciones: { valor: string; nombre: string }[];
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

function CamposRango({
  rango,
  onCambiar,
  unidad,
  atajos,
}: {
  rango: Rango;
  onCambiar: (r: Rango) => void;
  unidad: string;
  atajos?: { nombre: string; rango: Rango }[];
}) {
  return (
    <div className="space-y-3">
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
        <div className="space-y-1">
          <Label className="text-xs">Desde ({unidad})</Label>
          <Input
            inputMode="decimal"
            value={rango.desde}
            onChange={(e) => onCambiar({ ...rango, desde: e.target.value })}
            className="h-8"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Hasta ({unidad})</Label>
          <Input
            inputMode="decimal"
            value={rango.hasta}
            onChange={(e) => onCambiar({ ...rango, hasta: e.target.value })}
            className="h-8"
          />
        </div>
      </div>
    </div>
  );
}

export function FiltrosTablaONs({
  filtros,
  onCambiar,
  emisores,
  sectores,
}: {
  filtros: FiltrosON;
  onCambiar: (f: FiltrosON) => void;
  emisores: string[];
  sectores: string[];
}) {
  const poner = <K extends keyof FiltrosON>(clave: K, valor: FiltrosON[K]) =>
    onCambiar({ ...filtros, [clave]: valor });
  const hayAlgo = useMemo(
    () => JSON.stringify(filtros) !== JSON.stringify(SIN_FILTROS_ON),
    [filtros],
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Filter className="h-4 w-4" aria-hidden />
        Filtrar por:
      </span>
      <BotonFiltro
        etiqueta="Ticker"
        valor={filtros.ticker.trim() || null}
        onQuitar={() => poner('ticker', '')}
      >
        <Input
          value={filtros.ticker}
          onChange={(e) => poner('ticker', e.target.value)}
          placeholder="Ej.: YMCXO"
          className="h-8"
          autoFocus
        />
      </BotonFiltro>
      <BotonFiltro etiqueta="Emisora" valor={filtros.emisor} onQuitar={() => poner('emisor', null)}>
        <Lista
          buscar
          opciones={emisores.map((e) => ({ valor: e, nombre: e }))}
          valor={filtros.emisor}
          onElegir={(v) => poner('emisor', v)}
        />
      </BotonFiltro>
      <BotonFiltro etiqueta="Sector" valor={filtros.sector} onQuitar={() => poner('sector', null)}>
        <Lista
          opciones={sectores.map((s) => ({ valor: s, nombre: s }))}
          valor={filtros.sector}
          onElegir={(v) => poner('sector', v)}
        />
      </BotonFiltro>
      <BotonFiltro
        etiqueta="Legislación"
        valor={filtros.ley ? NOMBRE_LEY[filtros.ley] : null}
        onQuitar={() => poner('ley', null)}
        ancho="w-48"
      >
        <Lista
          opciones={(Object.keys(NOMBRE_LEY) as LeyON[]).map((l) => ({
            valor: l,
            nombre: NOMBRE_LEY[l],
          }))}
          valor={filtros.ley}
          onElegir={(v) => poner('ley', v as LeyON | null)}
        />
      </BotonFiltro>
      <BotonFiltro
        etiqueta="Interés"
        valor={textoRango(filtros.interes, ' %')}
        onQuitar={() => poner('interes', SIN_RANGO)}
      >
        <CamposRango
          rango={filtros.interes}
          unidad="% anual"
          onCambiar={(r) => poner('interes', r)}
        />
      </BotonFiltro>
      <BotonFiltro
        etiqueta="TIR"
        valor={textoRango(filtros.tir, ' %')}
        onQuitar={() => poner('tir', SIN_RANGO)}
      >
        <CamposRango rango={filtros.tir} unidad="%" onCambiar={(r) => poner('tir', r)} />
      </BotonFiltro>
      <BotonFiltro
        etiqueta="Paridad"
        valor={textoRango(filtros.paridad, ' %')}
        onQuitar={() => poner('paridad', SIN_RANGO)}
      >
        <CamposRango
          rango={filtros.paridad}
          unidad="%"
          onCambiar={(r) => poner('paridad', r)}
          atajos={[
            { nombre: 'Baja', rango: { desde: '', hasta: '99,99' } },
            { nombre: 'A la par', rango: { desde: '100', hasta: '103' } },
            { nombre: 'Alta', rango: { desde: '103,01', hasta: '' } },
          ]}
        />
      </BotonFiltro>
      <BotonFiltro
        etiqueta="Vencimiento"
        valor={textoRango(filtros.vencimiento)}
        onQuitar={() => poner('vencimiento', SIN_RANGO)}
      >
        <CamposRango
          rango={filtros.vencimiento}
          unidad="año"
          onCambiar={(r) => poner('vencimiento', r)}
        />
      </BotonFiltro>
      <BotonFiltro
        etiqueta="Estado"
        valor={filtros.estado === 'todas' ? null : NOMBRE_ESTADO_ON[filtros.estado]}
        onQuitar={() => poner('estado', 'todas')}
        ancho="w-52"
      >
        <Lista
          opciones={(Object.keys(NOMBRE_ESTADO_ON) as EstadoFiltroON[])
            .filter((e) => e !== 'todas')
            .map((e) => ({ valor: e, nombre: NOMBRE_ESTADO_ON[e] }))}
          valor={filtros.estado === 'todas' ? null : filtros.estado}
          onElegir={(v) => poner('estado', (v ?? 'todas') as EstadoFiltroON)}
        />
      </BotonFiltro>
      {hayAlgo && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => onCambiar(SIN_FILTROS_ON)}
        >
          Limpiar
        </Button>
      )}
    </div>
  );
}
