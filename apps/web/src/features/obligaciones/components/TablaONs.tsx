import { useNavigate } from 'react-router-dom';
import { Check, Plus, Star } from 'lucide-react';
import {
  ETIQUETAS_NIVEL_PARIDAD,
  nivelLiquidez,
  nivelParidad,
  type NivelLiquidez,
  type NivelParidad,
} from '@efe/shared/renta-fija';
import { ETIQUETAS_FRECUENCIA_ON, type ONResumida } from '@efe/shared/schemas';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { numero, porcentaje } from '../formato';
import { montoEn } from './IndicadoresON';

/**
 * Listado de ONs como tabla para la compu (pedido de Elías, 30/12/2026), con las reglas de las
 * tablas del admin: encabezado fijo, una línea por fila, sin scroll de costado y número y "%"
 * juntos. En el celular siguen las tarjetas. Toda la fila abre la ficha, salvo Comparar.
 */

const BARRA_SEMAFORO = {
  VERDE: 'bg-success',
  AMARILLO: 'bg-warning',
  ROJO: 'bg-destructive',
} as const;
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
const PARIDAD_CORTA: Record<NivelParidad, string> = {
  BAJA: 'Baja',
  A_LA_PAR: 'A la par',
  ALTA: 'Alta',
};
const NIVEL_CORTO: Record<NivelLiquidez, string> = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' };
const LEY_CORTA = { ARGENTINA: 'ARG', NUEVA_YORK: 'NY', OTRA: 'Otra' } as const;
const MONEDAS = ['ARS', 'USD'] as const;

/** Sub-columnas de ancho fijo para que las etiquetas queden alineadas fila a fila. */
const DOS_LIQUIDEZ = 'grid grid-cols-[3.5rem_3.5rem] gap-1';
const DOS_PARIDAD = 'grid grid-cols-[4.5rem_4.25rem] items-center gap-1.5';

function Pastilla({ texto, tono }: { texto: string; tono: keyof typeof TONO | null }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center justify-center whitespace-nowrap rounded-full border px-2 text-[11px] font-semibold',
        tono ? TONO[tono] : 'border-border text-muted-foreground',
      )}
    >
      {texto}
    </span>
  );
}

const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th
    scope="col"
    className={cn(
      'sticky z-[5] whitespace-nowrap bg-background px-2 py-2 text-left text-xs font-medium text-muted-foreground',
      className,
    )}
    style={{ top: 'calc(var(--alto-encabezado, 0px) + var(--alto-barra, 0px))' }}
  >
    {children}
  </th>
);

const Sub = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-semibold uppercase tracking-wide">{children}</span>
);

export function TablaONs({
  ons,
  elegidas,
  puedeElegir,
  onAlternar,
}: {
  ons: ONResumida[];
  elegidas: string[];
  puedeElegir: boolean;
  onAlternar: (ticker: string) => void;
}) {
  const navigate = useNavigate();
  return (
    <table className="w-full border-separate border-spacing-0 text-sm" aria-label="Listado de ONs">
      <thead>
        <tr className="[&>th]:border-b">
          <Th className="pl-4">Ticker</Th>
          <Th>Vence</Th>
          <Th>Ley</Th>
          <Th>Pago</Th>
          <Th>Frec.</Th>
          <Th className="text-right">Mín.</Th>
          <Th>Calificación</Th>
          <Th>
            <div>Liquidez</div>
            <div className={DOS_LIQUIDEZ}>
              {MONEDAS.map((m) => (
                <Sub key={m}>{m}</Sub>
              ))}
            </div>
          </Th>
          <Th className="text-right">TIR</Th>
          <Th>
            <div>Paridad</div>
            <div className={DOS_PARIDAD}>
              <span className="text-right">
                <Sub>%</Sub>
              </span>
              <Sub>Nivel</Sub>
            </div>
          </Th>
          <Th className="text-right">
            <span className="sr-only">Comparar</span>
          </Th>
        </tr>
      </thead>
      <tbody>
        {ons.map((on) => {
          const { analisis, precio } = on;
          const nivel = nivelParidad(analisis.paridad);
          const elegida = elegidas.includes(on.ticker);
          const c = on.emisor.clasificacion;
          const abrir = () => navigate(`/mas/ons/${on.ticker}`);
          return (
            <tr
              key={on.ticker}
              onClick={abrir}
              className={cn(
                'cursor-pointer transition hover:bg-accent/60 [&>td]:border-b [&>td]:px-2 [&>td]:py-1.5',
                elegida && 'bg-primary/5',
              )}
            >
              <td className="relative max-w-[15rem] whitespace-nowrap !pl-4">
                <span
                  className={cn(
                    'absolute inset-y-1 left-0 w-1 rounded-full',
                    c ? BARRA_SEMAFORO[c] : 'bg-muted',
                  )}
                  aria-hidden
                  title="Semáforo de EFE sobre la empresa"
                />
                <a
                  href={`/mas/ons/${on.ticker}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    abrir();
                  }}
                  className="font-semibold hover:underline"
                >
                  {on.ticker}
                </a>
                {on.enMonitor && (
                  <>
                    <Star
                      className="ml-1 inline h-3.5 w-3.5 fill-primary text-primary"
                      aria-hidden
                    />
                    <span className="sr-only">, en el monitor de EFE</span>
                  </>
                )}
                <span
                  className="ml-1.5 inline-block max-w-[9rem] truncate align-bottom text-xs text-muted-foreground"
                  title={on.emisor.nombre}
                >
                  {on.emisor.nombre}
                </span>
              </td>
              <td className="whitespace-nowrap tabular-nums">{fechaCorta(on.fechaVencimiento)}</td>
              <td>{LEY_CORTA[on.ley]}</td>
              <td>{on.monedaPago === 'CCL' ? 'Cable' : on.monedaPago === 'MEP' ? 'MEP' : '—'}</td>
              <td className="whitespace-nowrap">{ETIQUETAS_FRECUENCIA_ON[on.frecuencia]}</td>
              <td className="text-right tabular-nums">
                {on.laminaMinima ? numero(on.laminaMinima, 0) : '—'}
              </td>
              <td className="whitespace-nowrap">{on.calificacion ?? '—'}</td>
              <td>
                <div className={DOS_LIQUIDEZ}>
                  {MONEDAS.map((m) => {
                    const n = nivelLiquidez(montoEn(precio, m), m);
                    return (
                      <Pastilla
                        key={m}
                        texto={n ? NIVEL_CORTO[n] : '—'}
                        tono={n ? TONO_LIQUIDEZ[n] : null}
                      />
                    );
                  })}
                </div>
              </td>
              <td className="whitespace-nowrap text-right font-semibold tabular-nums text-primary">
                {analisis.tir !== null ? porcentaje(analisis.tir) : '—'}
              </td>
              <td>
                <div
                  className={DOS_PARIDAD}
                  title={nivel ? ETIQUETAS_NIVEL_PARIDAD[nivel] : undefined}
                >
                  <span className="whitespace-nowrap text-right tabular-nums">
                    {analisis.paridad && nivel ? porcentaje(analisis.paridad) : '—'}
                  </span>
                  <span>
                    {nivel && <Pastilla texto={PARIDAD_CORTA[nivel]} tono={TONO_PARIDAD[nivel]} />}
                  </span>
                </div>
              </td>
              <td className="text-right">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAlternar(on.ticker);
                  }}
                  disabled={!elegida && !puedeElegir}
                  aria-pressed={elegida}
                  aria-label={`${elegida ? 'Quitar de comparar' : 'Comparar'} ${on.ticker}`}
                  title={elegida ? 'Elegida para comparar' : 'Comparar'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-primary transition hover:bg-accent disabled:text-muted-foreground disabled:hover:bg-transparent"
                >
                  {elegida ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
