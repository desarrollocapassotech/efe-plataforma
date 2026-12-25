import type { ClasificacionEmisor } from '@efe/shared/schemas';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';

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
  /** Años que faltan para el vencimiento. */
  anios: number;
  /** TIR en %. */
  tir: number;
  clasificacion: ClasificacionEmisor | null;
}

const fmt = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 1 });

/**
 * Curva de rendimientos pensada para el celular: cada ON es un punto (años hasta que vence →
 * rendimiento por año), del color del semáforo de su empresa. Sin etiquetas encima de los
 * puntos (se pisaban): se toca uno y abajo aparece cuál es, con el botón a su ficha. Los
 * valores se pasan a number solo para dibujar; los textos exactos están en la lista.
 */
export default function CurvaRendimientos({
  puntos,
  onElegir,
}: {
  puntos: PuntoCurva[];
  onElegir: (ticker: string) => void;
}) {
  const [elegido, setElegido] = useState<PuntoCurva | null>(null);
  const ejes = token('muted-foreground');

  return (
    <div className="space-y-3">
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 12, bottom: 20, left: 0 }}>
            <CartesianGrid stroke={token('border')} />
            <XAxis
              type="number"
              dataKey="anios"
              name="Años hasta que vence"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: ejes }}
              tickFormatter={fmt}
              label={{
                value: 'Años hasta que vence',
                position: 'insideBottom',
                offset: -12,
                fontSize: 12,
                fill: ejes,
              }}
              domain={[0, 'auto']}
              allowDecimals={false}
            />
            <YAxis
              type="number"
              dataKey="tir"
              name="Rinde por año"
              width={40}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: ejes }}
              tickFormatter={(v: number) => `${fmt(v)}%`}
              domain={['auto', 'auto']}
            />
            <Scatter
              data={puntos}
              isAnimationActive={false}
              onClick={(d: { payload?: PuntoCurva }) => {
                if (d.payload) setElegido(d.payload);
              }}
              shape={(props: { cx?: number; cy?: number; payload?: PuntoCurva }) => {
                const p = props.payload;
                const c = p?.clasificacion;
                const activo = p !== undefined && p.ticker === elegido?.ticker;
                return (
                  <g className="cursor-pointer">
                    {/* Área de toque más grande que el punto, para el dedo. */}
                    <circle cx={props.cx} cy={props.cy} r={14} fill="transparent" />
                    <circle
                      cx={props.cx}
                      cy={props.cy}
                      r={activo ? 8 : 6}
                      fill={c ? token(TOKEN_SEMAFORO[c]) : ejes}
                      stroke={activo ? token('foreground') : token('card')}
                      strokeWidth={activo ? 2.5 : 1.5}
                    />
                  </g>
                );
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {elegido ? (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="min-w-0 text-sm">
            <p className="font-semibold">
              {elegido.ticker}{' '}
              <span className="font-normal text-muted-foreground">· {elegido.emisor}</span>
            </p>
            <p className="tabular-nums text-muted-foreground">
              Rinde {fmt(elegido.tir)}% por año · vence en {fmt(elegido.anios)}{' '}
              {elegido.anios === 1 ? 'año' : 'años'}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => onElegir(elegido.ticker)}>
            Ver <ChevronRight />
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Tocá un punto para ver qué ON es.</p>
      )}
    </div>
  );
}
