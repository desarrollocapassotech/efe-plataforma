import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Pencil, Plus, X } from 'lucide-react';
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
import type { ONAdmin } from '@efe/shared/schemas';
import { hoy } from '@efe/shared/fechas';
import { lineaTendencia, regresionLogaritmica } from '@efe/shared/renta-fija';
import { PageHeader } from '@/components/PageHeader';
import { EstadoListado } from '@/components/plataforma/comunes';
import { analisisDe, vencida } from '@/components/obligaciones/analisis';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { AYUDA_PANTALLA } from '@/lib/ayudas';
import { CLAVE_ONS, onsApi } from '@/lib/obligaciones';
import { cn } from '@/lib/utils';

/**
 * Curva de rendimientos en el admin (pedido de Elías, 30/12/2026): la misma de la web. Eje X
 * duration modificada, eje Y TIR, tendencia y = a + b·ln(x). Arranca con las ONs principales
 * (marca "En la curva principal") y deja sumar u ocultar otras. Solo ONs en dólares, publicadas
 * y sin vencer, con TIR y duration.
 */

/** Fuera de este rango la TIR suele venir de un precio viejo: aplasta el gráfico. */
const TIR_MIN = 0;
const TIR_MAX = 20;

interface Punto {
  id: string;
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

function puntoDe(o: ONAdmin, fecha: string): Punto | null {
  if (o.monedaEmision !== 'USD' || !o.publicada || vencida(o, fecha)) return null;
  const an = analisisDe(o, fecha);
  const y = an?.tir == null ? NaN : Number(an.tir);
  const x = an?.durationModificada == null ? NaN : Number(an.durationModificada);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x <= 0) return null;
  return { id: o.id, ticker: o.ticker, emisor: o.emisor.nombre, x, y };
}

export const CurvaONs = () => {
  const ons = useQuery({ queryKey: CLAVE_ONS, queryFn: onsApi.listar });
  const fecha = hoy();
  const [sumadas, setSumadas] = useState<string[]>([]);
  const [ocultas, setOcultas] = useState<string[]>([]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');

  const puntos = useMemo(() => {
    const m = new Map<string, Punto>();
    for (const o of ons.data ?? []) {
      const p = puntoDe(o, fecha);
      if (p) m.set(o.ticker, p);
    }
    return m;
  }, [ons.data, fecha]);
  const conPunto = (ons.data ?? []).filter((o) => puntos.has(o.ticker));
  const principales = conPunto.filter((o) => o.enCurvaPrincipal);
  const base = principales.length > 0 ? principales : conPunto;
  const enCurva = [
    ...base,
    ...conPunto.filter((o) => sumadas.includes(o.ticker) && !base.includes(o)),
  ];
  const visibles = enCurva
    .filter((o) => !ocultas.includes(o.ticker))
    .map((o) => puntos.get(o.ticker)!);
  const enRango = visibles.filter((p) => p.y >= TIR_MIN && p.y <= TIR_MAX);
  const fuera = visibles.length - enRango.length;

  const tendencia = regresionLogaritmica(enRango);
  const xMax = Math.max(1, ...enRango.map((p) => p.x));
  const linea = tendencia ? lineaTendencia(tendencia, 0.1, Math.ceil(xMax)) : [];
  const max = enRango.reduce<Punto | null>((m, p) => (!m || p.y > m.y ? p : m), null);
  const min = enRango.reduce<Punto | null>((m, p) => (!m || p.y < m.y ? p : m), null);
  const puntoElegido = enRango.find((p) => p.ticker === elegido) ?? null;

  const q = busqueda.trim().toLowerCase();
  const paraSumar = conPunto
    .filter((o) => !enCurva.includes(o))
    .filter(
      (o) => !q || o.ticker.toLowerCase().includes(q) || o.emisor.nombre.toLowerCase().includes(q),
    );
  const alternar = (t: string) =>
    setOcultas((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const ejes = token('muted-foreground');
  const color = token('primary');

  return (
    <div className="flex-1 space-y-4 p-3 sm:space-y-6 sm:p-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.curvaONs}
        breadcrumbs={[
          { label: 'Obligaciones negociables', to: '/bonds' },
          { label: 'Curva de rendimientos' },
        ]}
        title="Curva de rendimientos"
      />

      <EstadoListado
        cargando={ons.isPending}
        error={ons.error}
        vacio={!ons.isPending && puntos.size === 0}
        textoVacio="Todavía no hay ONs en dólares con TIR y duration para armar la curva."
        onReintentar={() => void ons.refetch()}
      >
        <div className="sticky top-[58px] z-10 -mx-3 flex flex-wrap items-center gap-1.5 bg-background/95 px-3 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0">
          {enCurva.map((o) => {
            const oculta = ocultas.includes(o.ticker);
            const sumada = !base.includes(o);
            return (
              <span
                key={o.ticker}
                className={cn(
                  'inline-flex h-7 items-center rounded-full border text-xs font-semibold',
                  oculta
                    ? 'border-border text-muted-foreground line-through'
                    : 'border-primary/30 bg-primary/10 text-primary',
                )}
              >
                <button
                  type="button"
                  onClick={() => alternar(o.ticker)}
                  className="inline-flex h-full items-center gap-1 pl-2 pr-1.5"
                  aria-label={`${oculta ? 'Mostrar' : 'Ocultar'} ${o.ticker}`}
                  aria-pressed={!oculta}
                >
                  {oculta ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {o.ticker}
                </button>
                {sumada && (
                  <button
                    type="button"
                    onClick={() => setSumadas((prev) => prev.filter((x) => x !== o.ticker))}
                    className="-ml-0.5 inline-flex h-full items-center pr-1.5"
                    aria-label={`Sacar ${o.ticker} de la curva`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            );
          })}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed px-2 text-xs font-semibold text-muted-foreground hover:bg-accent"
              >
                <Plus className="h-3 w-3" /> Sumar ON
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 space-y-2 p-3">
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar ticker o emisora"
                className="h-8"
                autoFocus
              />
              <ul className="max-h-64 overflow-y-auto">
                {paraSumar.map((o) => (
                  <li key={o.ticker}>
                    <button
                      type="button"
                      onClick={() => {
                        setSumadas((prev) => [...prev, o.ticker]);
                        setBusqueda('');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-semibold">{o.ticker}</span>{' '}
                        <span className="text-xs text-muted-foreground">{o.emisor.nombre}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {fmt(puntos.get(o.ticker)!.y, 2)}&nbsp;%
                      </span>
                    </button>
                  </li>
                ))}
                {paraSumar.length === 0 && (
                  <li className="px-2 py-1.5 text-sm text-muted-foreground">
                    No hay más ONs para sumar
                  </li>
                )}
              </ul>
            </PopoverContent>
          </Popover>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:max-w-md">
          {(
            [
              ['TIR máxima', max],
              ['TIR mínima', min],
            ] as const
          ).map(([titulo, p]) => (
            <Card key={titulo}>
              <CardContent className="p-3">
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
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="h-[65vh] min-h-80 p-2 sm:p-4">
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
                        <circle cx={props.cx} cy={props.cy} r={12} fill="transparent" />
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
          </CardContent>
        </Card>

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
              <Link to={`/bonds/${puntoElegido.id}/edit`}>
                <Pencil className="h-4 w-4" />
                Editar
              </Link>
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Hacé clic en un punto para ver qué ON es. La línea punteada es la tendencia.
            {fuera > 0 &&
              ` ${fuera === 1 ? '1 ON queda' : `${fuera} ONs quedan`} fuera del gráfico (TIR fuera de 0 a 20 %).`}
          </p>
        )}
      </EstadoListado>
    </div>
  );
};
