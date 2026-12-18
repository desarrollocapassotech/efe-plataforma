import type { ClasificacionEmisor } from '@efe/shared/schemas';
import {
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function token(nombre: string): string {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(`--${nombre}`).trim();
  return valor ? `hsl(${valor})` : 'currentColor';
}

const TOKEN_SEMAFORO: Readonly<Record<ClasificacionEmisor, string>> = {
  VERDE: 'success',
  AMARILLO: 'warning',
  ROJO: 'destructive',
};

export interface PuntoCurva {
  ticker: string;
  emisor: string;
  /** Duration modificada, en años. */
  duration: number;
  /** TIR en %. */
  tir: number;
  clasificacion: ClasificacionEmisor | null;
}

/**
 * Curva de rendimientos: cada ON es un punto (duration → TIR), del color del semáforo de su
 * emisor. Los valores se pasan a number solo para dibujar; los textos exactos están en la lista.
 */
export default function CurvaRendimientos({
  puntos,
  onElegir,
}: {
  puntos: PuntoCurva[];
  onElegir: (ticker: string) => void;
}) {
  const ejes = token('muted-foreground');
  const sinClasificar = token('muted-foreground');
  const fmt = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 1 });

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 16, right: 16, bottom: 16, left: 0 }}>
          <CartesianGrid stroke={token('border')} />
          <XAxis
            type="number"
            dataKey="duration"
            name="Duration"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: ejes }}
            tickFormatter={fmt}
            label={{
              value: 'Duration (años)',
              position: 'insideBottom',
              offset: -8,
              fontSize: 11,
              fill: ejes,
            }}
            domain={[0, 'auto']}
          />
          <YAxis
            type="number"
            dataKey="tir"
            name="TIR"
            width={44}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: ejes }}
            tickFormatter={(v: number) => `${fmt(v)}%`}
            domain={['auto', 'auto']}
          />
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as PuntoCurva | undefined;
              if (!active || !p) return null;
              return (
                <div className="space-y-0.5 rounded-md border bg-card px-3 py-2 text-xs shadow-md">
                  <p className="font-semibold">{p.ticker}</p>
                  <p className="text-muted-foreground">{p.emisor}</p>
                  <p className="tabular-nums">
                    TIR {fmt(p.tir)}% · duration {fmt(p.duration)}
                  </p>
                </div>
              );
            }}
          />
          <Scatter
            data={puntos}
            isAnimationActive={false}
            onClick={(d: { payload?: PuntoCurva }) => {
              if (d.payload) onElegir(d.payload.ticker);
            }}
            shape={(props: { cx?: number; cy?: number; payload?: PuntoCurva }) => {
              const c = props.payload?.clasificacion;
              return (
                <circle
                  cx={props.cx}
                  cy={props.cy}
                  r={6}
                  fill={c ? token(TOKEN_SEMAFORO[c]) : sinClasificar}
                  stroke={token('card')}
                  strokeWidth={1.5}
                  className="cursor-pointer"
                />
              );
            }}
          >
            <LabelList dataKey="ticker" position="top" fontSize={10} fill={ejes} />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
