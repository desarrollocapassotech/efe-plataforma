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

/** "USD 39,4 mil" (null si no se sabe el volumen). */
export function volumenTexto(precio: ONResumida['precio']): string | null {
  const monto = precio?.montoOperado ?? null;
  if (!precio || monto === null) return null;
  return `${precio.moneda === 'USD' ? 'USD' : '$'} ${montoCorto(monto)}`;
}

export function LiquidezEtiqueta({ precio }: { precio: ONResumida['precio'] }) {
  const texto = volumenTexto(precio);
  if (!precio || texto === null) return null;
  const nivel = nivelLiquidez(precio.montoOperado, precio.moneda === 'USD' ? 'USD' : 'ARS');
  if (!nivel) return null;
  return (
    <Etiqueta texto={ETIQUETAS_NIVEL_LIQUIDEZ[nivel]} tono={TONO_LIQUIDEZ[nivel]} valor={texto} />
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
