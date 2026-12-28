import {
  ETIQUETAS_NIVEL_LIQUIDEZ,
  ETIQUETAS_NIVEL_PARIDAD,
  montoCorto,
  nivelLiquidez,
  nivelParidad,
  type NivelLiquidez,
  type NivelParidad,
} from '@efe/shared/renta-fija';
import { ETIQUETAS_FRECUENCIA_ON, type ONResumida } from '@efe/shared/schemas';
import { cn } from '@/lib/utils';
import { numero, porcentaje } from '../formato';

/**
 * Indicadores del listado de ONs, como en la tabla de referencia de Elías (28/12/2026):
 * paridad y volumen con su etiqueta, y ley, pago, frecuencia y lámina mínima en una fila.
 */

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

function Etiqueta({
  texto,
  tono,
  valor,
}: {
  texto: string;
  tono: keyof typeof TONO;
  valor: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs',
        TONO[tono],
      )}
    >
      <span className="font-semibold">{texto}</span>
      <span className="tabular-nums text-foreground/80">{valor}</span>
    </span>
  );
}

export function ParidadEtiqueta({ paridad }: { paridad: string | null }) {
  const nivel = nivelParidad(paridad);
  if (!paridad || !nivel) return null;
  return (
    <Etiqueta
      texto={ETIQUETAS_NIVEL_PARIDAD[nivel]}
      tono={TONO_PARIDAD[nivel]}
      valor={porcentaje(paridad)}
    />
  );
}

type Precio = ONResumida['precio'];
type Moneda = 'USD' | 'ARS';
const SIMBOLO: Record<Moneda, string> = { USD: 'USD', ARS: '$' };
const NIVEL_CORTO: Record<NivelLiquidez, string> = { BAJA: 'baja', MEDIA: 'media', ALTA: 'alta' };

/** Volumen de la especie en dólares (la del precio) o de la especie en pesos. */
export function montoEn(precio: Precio, moneda: Moneda): string | null {
  if (!precio) return null;
  if (moneda === 'ARS') return precio.montoOperadoPesos ?? null;
  return precio.moneda === 'USD' ? precio.montoOperado : null;
}

/** "USD 39,4 mil" (null si no se sabe el volumen en esa moneda). */
export function volumenTexto(precio: Precio, moneda: Moneda = 'USD'): string | null {
  const monto = montoEn(precio, moneda);
  return monto === null ? null : `${SIMBOLO[moneda]} ${montoCorto(monto)}`;
}

/** Para el listado: "Liquidez" con dos columnas, ARS y USD, y en cada una solo el nivel. */
export function LiquidezEtiquetas({ precio }: { precio: Precio }) {
  const niveles = (['ARS', 'USD'] as const).map((moneda) => ({
    moneda,
    nivel: nivelLiquidez(montoEn(precio, moneda), moneda),
  }));
  if (niveles.every((n) => n.nivel === null)) return null;
  return (
    <div role="group" aria-label="Liquidez" className="space-y-0.5">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Liquidez</p>
      <div className="grid grid-cols-2 gap-1.5">
        {niveles.map(({ moneda, nivel }) => (
          <div key={moneda} className="flex items-center gap-1">
            <span className="text-[10px] font-semibold text-muted-foreground">{moneda}</span>
            <span
              className={cn(
                'inline-flex h-6 items-center rounded-full border px-2 text-xs font-semibold capitalize',
                nivel ? TONO[TONO_LIQUIDEZ[nivel]] : 'border-border text-muted-foreground',
              )}
            >
              {nivel ? NIVEL_CORTO[nivel] : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Para la ficha: cada liquidez con el volumen operado ese día. */
export function LiquidezConVolumen({ precio }: { precio: Precio }) {
  return (
    <>
      {(['USD', 'ARS'] as const).map((moneda) => {
        const monto = montoEn(precio, moneda);
        const nivel = nivelLiquidez(monto, moneda);
        if (!nivel) return null;
        return (
          <Etiqueta
            key={moneda}
            texto={ETIQUETAS_NIVEL_LIQUIDEZ[nivel]}
            tono={TONO_LIQUIDEZ[nivel]}
            valor={volumenTexto(precio, moneda)!}
          />
        );
      })}
    </>
  );
}

const LEY_CORTA = { ARGENTINA: 'ARG', NUEVA_YORK: 'NY', OTRA: 'Otra' } as const;

/** Ley, en qué dólar paga, cada cuánto y la lámina mínima, en una fila corta. */
export function LeyYPago({
  on,
  className,
}: {
  on: Pick<ONResumida, 'ley' | 'monedaPago' | 'frecuencia' | 'laminaMinima'>;
  className?: string;
}) {
  const datos = [
    ['Ley', LEY_CORTA[on.ley]],
    ['Pago', on.monedaPago === 'CCL' ? 'Cable' : on.monedaPago === 'MEP' ? 'MEP' : '—'],
    ['Frec.', ETIQUETAS_FRECUENCIA_ON[on.frecuencia]],
    ['Mín.', on.laminaMinima ? numero(on.laminaMinima, 0) : '—'],
  ] as const;
  return (
    <dl className={cn('grid grid-cols-4 gap-2 text-xs', className)}>
      {datos.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="min-w-0">
          <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{etiqueta}</dt>
          <dd className="truncate font-medium">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}
