import type { ONAdmin } from '@efe/shared/schemas';
import {
  ETIQUETAS_NIVEL_LIQUIDEZ,
  ETIQUETAS_NIVEL_PARIDAD,
  montoCorto,
  nivelLiquidez,
  nivelParidad,
  type NivelLiquidez,
  type NivelParidad,
} from '@efe/shared/renta-fija';
import { ETIQUETAS_FRECUENCIA_ON, numero } from '@/lib/obligaciones';

const TONO = {
  bueno: 'border-success/40 bg-success/10 text-success',
  medio: 'border-warning/50 bg-warning/10 text-warning',
  malo: 'border-destructive/40 bg-destructive/10 text-destructive',
} as const;

const TONO_PARIDAD: Record<NivelParidad, keyof typeof TONO> = {
  BAJA: 'bueno',
  A_LA_PAR: 'medio',
  ALTA: 'malo',
};
const TONO_LIQUIDEZ: Record<NivelLiquidez, keyof typeof TONO> = {
  BAJA: 'malo',
  MEDIA: 'medio',
  ALTA: 'bueno',
};

const Etiqueta = ({ texto, tono }: { texto: string; tono: keyof typeof TONO }) => (
  <span
    className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${TONO[tono]}`}
  >
    {texto}
  </span>
);

/** Paridad en % con su etiqueta: baja (menos de 100), a la par (100 a 103) o alta. */
export const ParidadCelda = ({ paridad }: { paridad: string | null }) => {
  const nivel = nivelParidad(paridad);
  if (!paridad || !nivel) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="whitespace-nowrap font-medium tabular-nums">{numero(paridad)}&nbsp;%</span>
      <Etiqueta texto={ETIQUETAS_NIVEL_PARIDAD[nivel]} tono={TONO_PARIDAD[nivel]} />
    </span>
  );
};

type Precio = ONAdmin['precio'];

/** Volumen de la especie en dólares (la del precio) o de la especie en pesos. */
const montoEn = (precio: Precio, moneda: 'USD' | 'ARS') => {
  if (!precio) return null;
  if (moneda === 'ARS') return precio.montoOperadoPesos;
  return precio.moneda === 'USD' ? precio.montoOperado : null;
};

const MONEDA_CORTA = { USD: 'USD', ARS: '$' } as const;
const MONEDA_LARGA = { USD: 'dólares', ARS: 'pesos' } as const;

/** "USD · Baja": liquidez en una moneda, sin el número (va en el tooltip). */
const LiquidezMoneda = ({ precio, moneda }: { precio: Precio; moneda: 'USD' | 'ARS' }) => {
  const monto = montoEn(precio, moneda);
  const nivel = nivelLiquidez(monto, moneda);
  const ayuda = nivel
    ? `${ETIQUETAS_NIVEL_LIQUIDEZ[nivel]} en ${MONEDA_LARGA[moneda]}: ${MONEDA_CORTA[moneda]} ${montoCorto(monto!)} operados`
    : `Sin dato de volumen en ${MONEDA_LARGA[moneda]}`;
  return (
    <span
      data-tooltip={ayuda}
      aria-label={ayuda}
      className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        nivel ? TONO[TONO_LIQUIDEZ[nivel]] : 'border-border text-muted-foreground'
      }`}
    >
      {MONEDA_CORTA[moneda]} · {nivel ? NIVEL_CORTO[nivel] : 'Sin dato'}
    </span>
  );
};

const NIVEL_CORTO: Record<NivelLiquidez, string> = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' };

/** Columna Liquidez: dos etiquetas chicas, en dólares y en pesos, sin el volumen. */
export const LiquidezCelda = ({ precio }: { precio: Precio }) => (
  <span className="inline-flex flex-col items-start gap-1">
    <LiquidezMoneda precio={precio} moneda="USD" />
    <LiquidezMoneda precio={precio} moneda="ARS" />
  </span>
);

/** Para el detalle: volumen operado en cada moneda, con su etiqueta de liquidez. */
export const VolumenDetalle = ({ precio }: { precio: Precio }) => (
  <dl className="grid grid-cols-2 gap-2">
    {(['USD', 'ARS'] as const).map((moneda) => {
      const monto = montoEn(precio, moneda);
      const nivel = nivelLiquidez(monto, moneda);
      return (
        <div key={moneda} className="rounded-lg border border-border p-3">
          <dt className="text-xs text-muted-foreground">En {MONEDA_LARGA[moneda]}</dt>
          <dd className="mt-0.5 space-y-1">
            <p className="whitespace-nowrap text-lg font-semibold tabular-nums">
              {monto === null ? '—' : `${MONEDA_CORTA[moneda]} ${montoCorto(monto)}`}
            </p>
            {nivel ? (
              <Etiqueta texto={ETIQUETAS_NIVEL_LIQUIDEZ[nivel]} tono={TONO_LIQUIDEZ[nivel]} />
            ) : (
              <p className="text-xs text-muted-foreground">Sin dato</p>
            )}
          </dd>
        </div>
      );
    })}
  </dl>
);

const LEY_CORTA = { ARGENTINA: 'ARG', NUEVA_YORK: 'NY', OTRA: 'Otra' } as const;

/** Ley, en qué dólar paga, cada cuánto y la lámina mínima, como en la tabla de referencia. */
export const LeyYPago = ({
  on,
}: {
  on: Pick<ONAdmin, 'ley' | 'monedaPago' | 'frecuencia' | 'laminaMinima'>;
}) => (
  <dl className="grid grid-cols-[auto_auto_auto_auto] gap-x-2 whitespace-nowrap text-xs">
    {(
      [
        ['Ley', LEY_CORTA[on.ley]],
        ['Pago', on.monedaPago === 'CCL' ? 'Cable' : on.monedaPago === 'MEP' ? 'MEP' : '—'],
        ['Frec.', ETIQUETAS_FRECUENCIA_ON[on.frecuencia]],
        ['Mín.', on.laminaMinima ? numero(on.laminaMinima, 0) : '—'],
      ] as const
    ).map(([etiqueta, valor]) => (
      <div key={etiqueta}>
        <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{etiqueta}</dt>
        <dd className="font-medium">{valor}</dd>
      </div>
    ))}
  </dl>
);
