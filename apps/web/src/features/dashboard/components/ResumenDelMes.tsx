import { comparar, esCero, formatearMoneda, type Moneda } from '@efe/shared/dinero';
import type { ResumenMoneda } from '@efe/shared/schemas';
import { AlertTriangle, Clock } from 'lucide-react';
import { porcentajeRedondo } from '@/lib/formato';
import { cn } from '@/lib/utils';

/**
 * La tarjeta principal del inicio: cuánto te queda este mes (la cifra protagonista),
 * ingresos y egresos, y qué parte de los ingresos ya se fue. Sin textos de
 * ayuda ni comparaciones: solo las cifras.
 */
/**
 * Parte del total que todavía no llegó (fijos sin cargar, cuotas sin vencer), en amarillo
 * suave. Si es todo, no se repite la cifra.
 */
function PorVenir({ monto, total, moneda }: { monto: string; total: string; moneda: Moneda }) {
  if (esCero(monto)) return null;
  return (
    <dd className="flex items-center gap-1 text-xs text-gold-light">
      <Clock className="h-3 w-3 shrink-0" aria-hidden />
      {comparar(monto, total) === 0
        ? 'Todo por venir'
        : `${formatearMoneda(monto, moneda, { decimales: 0 })} por venir`}
    </dd>
  );
}

export function ResumenDelMes({ resumen }: { resumen: ResumenMoneda }) {
  const { moneda, ingresos, gastos, saldo, porcentajeGastado, gastosTarjeta } = resumen;
  const { ingresosPorVenir, gastosPorVenir } = resumen;
  const negativo = saldo.startsWith('-') && !esCero(saldo);
  const pct = porcentajeGastado;
  // Severidad del medidor: hasta 80 % normal, 80–100 % atención, más de 100 % pasado.
  const nivel =
    pct === null
      ? null
      : comparar(pct, 100) > 0
        ? 'pasado'
        : comparar(pct, 80) >= 0
          ? 'atencion'
          : 'normal';
  const ancho = pct === null ? 0 : Math.min(Number(pct), 100); // Solo para dibujar el ancho.

  return (
    <section
      aria-label="Resumen del mes"
      className="space-y-5 rounded-xl bg-primary px-5 py-5 text-primary-foreground"
    >
      <div className="space-y-1">
        {/* En negativo la cifra habla sola (lleva el signo menos). */}
        {!negativo && <p className="text-sm opacity-80">Te queda este mes</p>}
        <p className="font-display text-4xl font-semibold leading-tight sm:text-5xl">
          {formatearMoneda(saldo, moneda, { decimales: 0 })}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-primary-foreground/10 px-3 py-2.5">
          <dt className="text-xs opacity-80">Ingresos</dt>
          <dd className="text-lg font-semibold">
            {formatearMoneda(ingresos, moneda, { decimales: 0 })}
          </dd>
          <PorVenir monto={ingresosPorVenir} total={ingresos} moneda={moneda} />
        </div>
        <div className="rounded-lg bg-primary-foreground/10 px-3 py-2.5">
          <dt className="text-xs opacity-80">Egresos</dt>
          <dd className="text-lg font-semibold">
            {formatearMoneda(gastos, moneda, { decimales: 0 })}
          </dd>
          {/* Si todo es con tarjeta, sería la misma cifra dos veces. */}
          {!esCero(gastosTarjeta) && comparar(gastosTarjeta, gastos) !== 0 && (
            <dd className="text-xs opacity-80">
              {formatearMoneda(gastosTarjeta, moneda, { decimales: 0 })} con tarjeta
            </dd>
          )}
          <PorVenir monto={gastosPorVenir} total={gastos} moneda={moneda} />
        </div>
      </dl>

      {pct !== null && (
        <div className="space-y-2">
          <div
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(ancho)}
            aria-label="Parte de los ingresos que ya se fue en egresos"
            className="h-2 overflow-hidden rounded-full bg-primary-foreground/20"
          >
            <div
              className={cn(
                'h-full rounded-full',
                nivel === 'normal' && 'bg-gold-light',
                nivel === 'atencion' && 'bg-warning',
                nivel === 'pasado' && 'bg-destructive',
              )}
              style={{ width: `${ancho}%` }}
            />
          </div>
          <p className="flex items-center gap-1.5 text-sm">
            {nivel === 'pasado' && <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />}
            Egresos: {porcentajeRedondo(pct)} de los ingresos
          </p>
        </div>
      )}
    </section>
  );
}
