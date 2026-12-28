import { lineaTendencia, regresionLogaritmica } from '@efe/shared/renta-fija';
import type { ONResumida } from '@efe/shared/schemas';
import { ChevronRight, Eye, EyeOff, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Scatter,
  XAxis,
  YAxis,
} from 'recharts';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { BarraFija, Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import { ayudaDe } from '../components/Termino';
import { useONs } from '../hooks';

/** Fuera de este rango la TIR suele venir de un precio viejo: aplasta el gráfico. */
const TIR_MIN = 0;
const TIR_MAX = 20;

interface Punto {
  ticker: string;
  emisor: string;
  /** Duration modificada, en años. */
  x: number;
  /** TIR anual, en %. */
  y: number;
}

const fmt = (v: number, d = 1) =>
  v.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });

function token(nombre: string): string {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(`--${nombre}`).trim();
  return valor ? `hsl(${valor})` : 'currentColor';
}

const lista = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);

/** Punto de la curva de una ON en dólares con TIR y duration (null si le falta alguno). */
function puntoDe(o: ONResumida): Punto | null {
  if (o.monedaEmision !== 'USD') return null;
  const y = o.analisis.tir === null ? NaN : Number(o.analisis.tir);
  const x = o.analisis.durationModificada === null ? NaN : Number(o.analisis.durationModificada);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x <= 0) return null;
  return { ticker: o.ticker, emisor: o.emisor.nombre, x, y };
}

function Curva() {
  const consulta = useONs(true);
  const [params, setParams] = useSearchParams();
  const [sumando, setSumando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [elegido, setElegido] = useState<string | null>(null);

  const ons = useMemo(() => consulta.data ?? [], [consulta.data]);
  const sumadas = lista(params.get('sumar'));
  const ocultas = lista(params.get('ocultar'));

  // Las principales se marcan en el admin. Si todavía no hay ninguna marcada, van todas.
  const principales = ons.filter((o) => o.enCurvaPrincipal);
  const base = principales.length > 0 ? principales : ons;
  const enCurva = [
    ...base,
    ...ons.filter((o) => sumadas.includes(o.ticker) && !base.includes(o)),
  ].filter((o) => puntoDe(o) !== null);

  const todos = enCurva.map((o) => puntoDe(o)!);
  const visibles = todos.filter((p) => !ocultas.includes(p.ticker));
  const enRango = visibles.filter((p) => p.y >= TIR_MIN && p.y <= TIR_MAX);
  const fuera = visibles.length - enRango.length;

  const tendencia = regresionLogaritmica(enRango);
  const xMax = Math.max(1, ...enRango.map((p) => p.x));
  const linea = tendencia ? lineaTendencia(tendencia, 0.1, Math.ceil(xMax)) : [];
  const max = enRango.reduce<Punto | null>((m, p) => (!m || p.y > m.y ? p : m), null);
  const min = enRango.reduce<Punto | null>((m, p) => (!m || p.y < m.y ? p : m), null);
  const puntoElegido = enRango.find((p) => p.ticker === elegido) ?? null;

  const guardar = (clave: 'sumar' | 'ocultar', valores: string[]) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (valores.length) p.set(clave, valores.join(','));
        else p.delete(clave);
        return p;
      },
      { replace: true },
    );
  const alternarVisible = (t: string) =>
    guardar('ocultar', ocultas.includes(t) ? ocultas.filter((x) => x !== t) : [...ocultas, t]);
  const sumar = (t: string) => {
    guardar('sumar', [...sumadas, t]);
    setSumando(false);
    setBusqueda('');
  };
  const quitar = (t: string) => {
    guardar(
      'sumar',
      sumadas.filter((x) => x !== t),
    );
    if (elegido === t) setElegido(null);
  };

  const q = busqueda.trim().toLowerCase();
  const paraSumar = ons
    .filter((o) => puntoDe(o) !== null && !enCurva.includes(o))
    .filter(
      (o) => !q || o.ticker.toLowerCase().includes(q) || o.emisor.nombre.toLowerCase().includes(q),
    );

  if (consulta.isPending) return <Cargando texto="Cargando la curva…" forma="tarjetas" filas={2} />;
  if (consulta.isError) {
    return (
      <ErrorCarga
        mensaje="No pudimos cargar las ONs."
        onReintentar={() => void consulta.refetch()}
      />
    );
  }
  if (!ons.some((o) => puntoDe(o) !== null)) {
    return (
      <Vacio
        icono={Search}
        titulo="Todavía no hay ONs con precio para armar la curva"
        texto="Aparece cuando las ONs tienen TIR y duration."
      />
    );
  }

  const ejes = token('muted-foreground');
  const color = token('primary');

  return (
    <Aparecer>
      <BarraFija>
        <div className="flex flex-wrap gap-1.5" aria-label="ONs en la curva">
          {enCurva.map((o) => {
            const oculta = ocultas.includes(o.ticker);
            const sumada = !base.includes(o);
            return (
              <span
                key={o.ticker}
                className={cn(
                  'inline-flex h-8 items-center rounded-full border text-xs font-semibold',
                  oculta
                    ? 'border-border text-muted-foreground line-through'
                    : 'border-primary/30 bg-primary/10 text-primary',
                )}
              >
                <button
                  type="button"
                  onClick={() => alternarVisible(o.ticker)}
                  className="inline-flex h-full items-center gap-1 pl-2.5 pr-2"
                  aria-label={`${oculta ? 'Mostrar' : 'Ocultar'} ${o.ticker}`}
                  aria-pressed={!oculta}
                >
                  {oculta ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {o.ticker}
                </button>
                {sumada && (
                  <button
                    type="button"
                    onClick={() => quitar(o.ticker)}
                    className="-ml-1 inline-flex h-full items-center pr-2"
                    aria-label={`Sacar ${o.ticker} de la curva`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </span>
            );
          })}
          <button
            type="button"
            onClick={() => setSumando(true)}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed px-2.5 text-xs font-semibold text-muted-foreground hover:bg-accent"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden /> Sumar ON
          </button>
        </div>
      </BarraFija>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['TIR máxima', max],
            ['TIR mínima', min],
          ] as const
        ).map(([titulo, p]) => (
          <div key={titulo} className="rounded-xl border bg-card p-3">
            <p className="text-xs text-muted-foreground">{titulo}</p>
            <p className="mt-0.5 font-semibold tabular-nums">
              {p ? (
                <>
                  {p.ticker}: {fmt(p.y, 2)}&nbsp;%
                </>
              ) : (
                '—'
              )}
            </p>
          </div>
        ))}
      </div>

      <div className="-mx-4 h-[65dvh] min-h-80 lg:mx-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart margin={{ top: 16, right: 16, bottom: 24, left: 0 }}>
            <CartesianGrid stroke={token('border')} vertical={false} />
            <XAxis
              type="number"
              dataKey="x"
              domain={[0, Math.ceil(xMax)]}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: ejes }}
              tickFormatter={(v: number) => fmt(v, 0)}
              label={{
                value: 'Duration modificada (años)',
                position: 'insideBottom',
                offset: -14,
                fontSize: 12,
                fill: ejes,
              }}
            />
            <YAxis
              type="number"
              dataKey="y"
              width={44}
              domain={['auto', 'auto']}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: ejes }}
              tickFormatter={(v: number) => `${fmt(v, 0)}%`}
            />
            {linea.length > 0 && (
              <Line
                data={linea}
                dataKey="y"
                type="monotone"
                dot={false}
                stroke={color}
                strokeWidth={1.5}
                strokeDasharray="5 4"
                isAnimationActive={false}
                legendType="none"
              />
            )}
            <Scatter
              data={enRango}
              isAnimationActive={false}
              onClick={(d: { payload?: Punto }) => d.payload && setElegido(d.payload.ticker)}
              shape={(props: { cx?: number; cy?: number; payload?: Punto }) => {
                const activo = props.payload?.ticker === elegido;
                return (
                  <g className="cursor-pointer">
                    <circle cx={props.cx} cy={props.cy} r={14} fill="transparent" />
                    <circle
                      cx={props.cx}
                      cy={props.cy}
                      r={activo ? 7 : 5}
                      fill={color}
                      stroke={activo ? token('foreground') : token('card')}
                      strokeWidth={activo ? 2 : 1}
                    />
                  </g>
                );
              }}
            >
              <LabelList dataKey="ticker" position="top" fontSize={10} fill={ejes} offset={8} />
            </Scatter>
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {puntoElegido ? (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="min-w-0 text-sm">
            <p className="font-semibold">
              {puntoElegido.ticker}{' '}
              <span className="font-normal text-muted-foreground">· {puntoElegido.emisor}</span>
            </p>
            <p className="tabular-nums text-muted-foreground">
              TIR {fmt(puntoElegido.y, 2)}&nbsp;% · duration {fmt(puntoElegido.x, 2)}
              {tendencia && (
                <>
                  {' · '}
                  {puntoElegido.y >= tendencia.a + tendencia.b * Math.log(puntoElegido.x)
                    ? 'arriba de la curva'
                    : 'debajo de la curva'}
                </>
              )}
            </p>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link to={`/mas/ons/${puntoElegido.ticker}`}>
              Ver <ChevronRight />
            </Link>
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Tocá un punto para ver qué ON es. La línea punteada es la tendencia.
          {fuera > 0 && ` ${fuera === 1 ? '1 ON queda' : `${fuera} ONs quedan`} fuera del gráfico.`}
        </p>
      )}

      <AvisoNoRecomendacion />

      <Panel
        abierto={sumando}
        onAbiertoChange={setSumando}
        titulo="Sumar una ON a la curva"
        descripcion="Solo ONs en dólares con TIR"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Buscar ON para sumar"
              placeholder="Buscar empresa o ticker"
              className="h-11 pl-9"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              maxLength={60}
            />
          </div>
          {paraSumar.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No hay más ONs para sumar{q ? ' con esa búsqueda' : ''}.
            </p>
          ) : (
            <ul className="divide-y">
              {paraSumar.map((o) => (
                <li key={o.ticker}>
                  <button
                    type="button"
                    onClick={() => sumar(o.ticker)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-sm"
                  >
                    <span className="min-w-0">
                      <span className="font-semibold">{o.ticker}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {o.emisor.nombre}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums">
                      {fmt(Number(o.analisis.tir), 2)}&nbsp;%
                      <Plus className="h-4 w-4 text-primary" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </Aparecer>
  );
}

/** Curva de rendimientos de ONs en dólares (TIR contra duration), en una página propia. */
export function CurvaPage() {
  return (
    <Pagina titulo="Curva de rendimientos" volverA="/mas/ons" ayuda={ayudaDe('curva')}>
      <ConAnalizador>
        <Curva />
      </ConAnalizador>
    </Pagina>
  );
}
