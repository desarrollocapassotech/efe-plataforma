import { comparar, esCero, formatearMoneda, type Moneda } from '@efe/shared/dinero';
import type { ResumenMoneda, TipoMovimiento } from '@efe/shared/schemas';
import { ChevronRight, Clock, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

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

/**
 * Lo puesto en objetivos en el mes: una fila angosta debajo de Ingresos y Egresos, para no
 * achicarlos. Tocarla lleva a Objetivos (si hay `onClick`).
 */
function FilaObjetivos({
  titulo,
  monto,
  onClick,
}: {
  titulo: string;
  monto: string;
  onClick?: () => void;
}) {
  const clase =
    'flex w-full items-center justify-between gap-3 rounded-lg bg-primary-foreground/10 px-3 py-2 text-left';
  const contenido = (
    <>
      <span className="text-xs opacity-80">{titulo}</span>
      <span className="flex items-center gap-1 font-semibold">
        {monto}
        {onClick && <ChevronRight className="h-4 w-4 opacity-80" aria-hidden />}
      </span>
    </>
  );
  if (!onClick) return <div className={clase}>{contenido}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${titulo}: ${monto}. Ver objetivos`}
      className={cn(
        clase,
        'transition hover:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light active:scale-[0.98]',
      )}
    >
      {contenido}
    </button>
  );
}

/**
 * La tarjeta principal del inicio: cuánto te queda este mes (la cifra protagonista),
 * ingresos y egresos, y abajo lo que pusiste en objetivos. Lo que va a objetivos no es
 * gasto, pero ya no está para gastar: por eso se resta de lo que queda.
 */
export function ResumenDelMes({
  resumen,
  onCargar,
  onVerObjetivos,
}: {
  resumen: ResumenMoneda;
  /** Tocar Ingresos o Egresos abre la carga de ese tipo. */
  onCargar?: (tipo: TipoMovimiento) => void;
  /** Tocar la fila de objetivos lleva a Objetivos. */
  onVerObjetivos?: () => void;
}) {
  const { moneda, ingresos, gastos, aportesObjetivos, disponible } = resumen;
  const { ingresosPorVenir, gastosPorVenir } = resumen;
  const negativo = disponible.startsWith('-') && !esCero(disponible);
  // Si en el mes se retiró más de lo que se aportó, los objetivos suman en vez de restar.
  const retirado = aportesObjetivos.startsWith('-');

  return (
    <section
      aria-label="Resumen del mes"
      className="space-y-5 rounded-xl bg-primary px-5 py-5 text-primary-foreground"
    >
      <div className="space-y-1">
        {/* En negativo la cifra habla sola (lleva el signo menos). */}
        {!negativo && <p className="text-sm opacity-80">Te queda este mes</p>}
        <p className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
          {formatearMoneda(disponible, moneda, { decimales: 0 })}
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
          <PorVenir monto={gastosPorVenir} total={gastos} moneda={moneda} />
        </Cifra>
      </div>

      {!esCero(aportesObjetivos) && (
        <FilaObjetivos
          titulo={retirado ? 'Retirado de objetivos' : 'Puesto en objetivos'}
          monto={formatearMoneda(aportesObjetivos.replace('-', ''), moneda, { decimales: 0 })}
          onClick={onVerObjetivos}
        />
      )}
    </section>
  );
}
