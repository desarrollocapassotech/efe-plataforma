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

/** Etiqueta corta de paridad para la tabla (la columna ya dice "Paridad"). */
const PARIDAD_CORTA: Record<NivelParidad, string> = {
  BAJA: 'Baja',
  A_LA_PAR: 'A la par',
  ALTA: 'Alta',
};

/** Dos sub-columnas de ancho fijo (valor | nivel) para que todas las filas queden alineadas. */
const SUBCOLUMNAS_PARIDAD = 'grid grid-cols-[4.5rem_4.25rem] items-center gap-1.5';

/** Sub-encabezados "%" y "Nivel" debajo del título de la columna Paridad. */
export const SubencabezadosParidad = () => (
  <div
    className={`${SUBCOLUMNAS_PARIDAD} text-[10px] font-semibold uppercase tracking-wide text-muted-foreground`}
  >
    <span className="text-right">%</span>
    <span>Nivel</span>
  </div>
);

/** Paridad: el % alineado a la derecha y su etiqueta (baja, a la par o alta) en su sub-columna. */
export const ParidadCelda = ({ paridad }: { paridad: string | null }) => {
  const nivel = nivelParidad(paridad);
  return (
    <span
      className={SUBCOLUMNAS_PARIDAD}
      data-tooltip={nivel ? ETIQUETAS_NIVEL_PARIDAD[nivel] : undefined}
    >
      <span className="whitespace-nowrap text-right font-medium tabular-nums">
        {paridad && nivel ? (
          <>{numero(paridad)}&nbsp;%</>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </span>
      <span>{nivel && <Etiqueta texto={PARIDAD_CORTA[nivel]} tono={TONO_PARIDAD[nivel]} />}</span>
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

const NIVEL_CORTO: Record<NivelLiquidez, string> = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' };

/** Orden de las monedas en la columna Liquidez: ARS y USD, como los sub-encabezados. */
export const MONEDAS_LIQUIDEZ = ['ARS', 'USD'] as const;

/** Ancho fijo de cada sub-columna, para que la etiqueta quede justo debajo de su moneda. */
const SUBCOLUMNAS = 'grid grid-cols-[3.5rem_3.5rem] gap-1';

/** Sub-encabezados "ARS" y "USD" debajo del título de la columna Liquidez. */
export const SubencabezadosLiquidez = () => (
  <div
    className={`${SUBCOLUMNAS} text-[10px] font-semibold uppercase tracking-wide text-muted-foreground`}
  >
    {MONEDAS_LIQUIDEZ.map((m) => (
      <span key={m}>{m}</span>
    ))}
  </div>
);

/** Etiqueta de liquidez en una moneda, solo con el nivel (el volumen va en el tooltip). */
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
      className={`inline-block w-fit whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        nivel ? TONO[TONO_LIQUIDEZ[nivel]] : 'border-border text-muted-foreground'
      }`}
    >
      {nivel ? NIVEL_CORTO[nivel] : '—'}
    </span>
  );
};

/** Columna Liquidez: el nivel en pesos y en dólares, uno al lado del otro, sin el volumen. */
export const LiquidezCelda = ({ precio }: { precio: Precio }) => (
  <span className={SUBCOLUMNAS}>
    {MONEDAS_LIQUIDEZ.map((m) => (
      <LiquidezMoneda key={m} precio={precio} moneda={m} />
    ))}
  </span>
);

/** Para las tarjetas del celular: "Liquidez  ARS [Alta]  USD [Baja]". */
export const LiquidezEnLinea = ({ precio }: { precio: Precio }) => (
  <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
    Liquidez
    {MONEDAS_LIQUIDEZ.map((m) => (
      <span key={m} className="inline-flex items-center gap-1">
        {m}
        <LiquidezMoneda precio={precio} moneda={m} />
      </span>
    ))}
  </span>
);

/** Para el detalle: volumen operado en cada moneda, con su etiqueta de liquidez. */
export const VolumenDetalle = ({ precio }: { precio: Precio }) => (
  <dl className="grid grid-cols-2 gap-2">
    {MONEDAS_LIQUIDEZ.map((moneda) => {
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

type DatosLey = Pick<ONAdmin, 'ley' | 'monedaPago' | 'frecuencia' | 'laminaMinima'>;

/** Ley, pago, frecuencia y mínimo: cada uno con su rótulo corto y su valor. */
export const datosLeyYPago = (on: DatosLey) =>
  [
    ['Ley', LEY_CORTA[on.ley]],
    ['Pago', on.monedaPago === 'CCL' ? 'Cable' : on.monedaPago === 'MEP' ? 'MEP' : '—'],
    ['Frec.', ETIQUETAS_FRECUENCIA_ON[on.frecuencia]],
    ['Mín.', on.laminaMinima ? numero(on.laminaMinima, 0) : '—'],
  ] as const;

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
