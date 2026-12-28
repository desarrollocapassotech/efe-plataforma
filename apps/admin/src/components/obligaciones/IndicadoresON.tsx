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

/** Volumen operado en el día del último precio, con su etiqueta de liquidez. */
export const VolumenCelda = ({ on }: { on: Pick<ONAdmin, 'precio'> }) => {
  const monto = on.precio?.montoOperado ?? null;
  if (!on.precio || monto === null) return <span className="text-muted-foreground">Sin dato</span>;
  const moneda = on.precio.moneda === 'USD' ? 'USD' : 'ARS';
  const nivel = nivelLiquidez(monto, moneda);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="whitespace-nowrap tabular-nums">
        {moneda === 'USD' ? 'USD' : '$'} {montoCorto(monto)}
      </span>
      {nivel && <Etiqueta texto={ETIQUETAS_NIVEL_LIQUIDEZ[nivel]} tono={TONO_LIQUIDEZ[nivel]} />}
    </span>
  );
};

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
