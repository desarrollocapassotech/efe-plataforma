import { comparar, esCero, formatearMoneda, type Moneda } from '@efe/shared/dinero';
import type { ResumenMoneda, TipoMovimiento } from '@efe/shared/schemas';
import { AlertTriangle, Clock, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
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
    <span className="flex items-center gap-1 text-xs text-gold-light">
      <Clock className="h-3 w-3 shrink-0" aria-hidden />
      {comparar(monto, total) === 0
        ? 'Todo por venir'
        : `${formatearMoneda(monto, moneda, { decimales: 0 })} por venir`}
    </span>
  );
}

/** Ingresos o Egresos: tocarlo abre la carga de ese tipo (si hay `onCargar`). */
function Cifra({
  titulo,
  accion,
  onClick,
  children,
}: {
  titulo: string;
  accion: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const clase = 'block w-full rounded-lg bg-primary-foreground/10 px-3 py-2.5 text-left';
  const contenido = (
    <>
      <span className="flex items-center justify-between text-xs opacity-80">
        {titulo}
        {onClick && <Plus className="h-4 w-4" aria-hidden />}
      </span>
      {children}
    </>
  );
  if (!onClick) return <div className={clase}>{contenido}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={accion}
      className={cn(
        clase,
        'transition hover:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light active:scale-[0.98]',
      )}
    >
      {contenido}
    </button>
  );
}

export function ResumenDelMes({
  resumen,
  onCargar,
}: {
  resumen: ResumenMoneda;
  /** Tocar Ingresos o Egresos abre la carga de ese tipo. */
  onCargar?: (tipo: TipoMovimiento) => void;
}) {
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

      <div className="grid grid-cols-2 gap-3">
        <Cifra
          titulo="Ingresos"
          accion={`Ingresos: ${formatearMoneda(ingresos, moneda, { decimales: 0 })}. Cargar ingreso`}
          onClick={onCargar && (() => onCargar('INGRESO'))}
        >
          <span className="block text-lg font-semibold">
            {formatearMoneda(ingresos, moneda, { decimales: 0 })}
          </span>
          <PorVenir monto={ingresosPorVenir} total={ingresos} moneda={moneda} />
        </Cifra>
        <Cifra
          titulo="Egresos"
          accion={`Egresos: ${formatearMoneda(gastos, moneda, { decimales: 0 })}. Cargar egreso`}
          onClick={onCargar && (() => onCargar('GASTO'))}
        >
          <span className="block text-lg font-semibold">
            {formatearMoneda(gastos, moneda, { decimales: 0 })}
          </span>
          {/* Si todo es con tarjeta, sería la misma cifra dos veces. */}
          {!esCero(gastosTarjeta) && comparar(gastosTarjeta, gastos) !== 0 && (
            <span className="block text-xs opacity-80">
              {formatearMoneda(gastosTarjeta, moneda, { decimales: 0 })} con tarjeta
            </span>
          )}
          <PorVenir monto={gastosPorVenir} total={gastos} moneda={moneda} />
        </Cifra>
      </div>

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
