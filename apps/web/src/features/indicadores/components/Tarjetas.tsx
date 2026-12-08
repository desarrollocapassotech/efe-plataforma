import { comparar, formatearMoneda } from '@efe/shared/dinero';
import type { Indicadores, ValorIndicador } from '@efe/shared/schemas';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { fechaCorta, nombrePeriodo } from '@/lib/fechas-ui';
import { formatearPorcentaje, formatearPuntos } from '../formato';
import { InfoAyuda } from './InfoAyuda';

/** Fecha del dato + fuente: el producto exige que siempre estén a la vista. */
export function Procedencia({ valor, mensual }: { valor: ValorIndicador; mensual?: boolean }) {
  return (
    <p className="text-[11px] leading-tight text-muted-foreground">
      {mensual
        ? `Dato de ${nombrePeriodo(valor.fecha.slice(0, 7)).toLowerCase()}`
        : `Dato del ${fechaCorta(valor.fecha)}`}{' '}
      · Fuente:{' '}
      {valor.urlFuente ? (
        <a
          href={valor.urlFuente}
          target="_blank"
          rel="noreferrer"
          className="underline-offset-2 hover:underline"
        >
          {valor.fuente}
        </a>
      ) : (
        valor.fuente
      )}
    </p>
  );
}

/** Variación con flecha (sin rojo/verde: que el dólar suba no es bueno ni malo para todos). */
export function Variacion({ variacion, contra }: { variacion: string | null; contra: string }) {
  if (variacion === null) return null;
  const sentido = comparar(variacion, 0);
  const Icono = sentido > 0 ? ArrowUpRight : sentido < 0 ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
      <Icono className="h-3.5 w-3.5" aria-hidden />
      {formatearPorcentaje(variacion, 1, true)} {contra}
    </span>
  );
}

const NOMBRES = { OFICIAL: 'Dólar oficial', MEP: 'Dólar MEP', CCL: 'Dólar CCL' } as const;

const TARJETA = 'flex flex-col gap-2 rounded-xl border bg-card px-4 py-3';

/** Título de una tarjeta con su ícono de información. */
function Titulo({
  texto,
  ayuda,
}: {
  texto: string;
  ayuda: Parameters<typeof InfoAyuda>[0]['clave'];
}) {
  return (
    <h2 className="flex items-center gap-1.5 text-sm font-semibold">
      {texto}
      <InfoAyuda clave={ayuda} />
    </h2>
  );
}

const SinDato = () => (
  <p className="text-sm text-muted-foreground">Todavía no tenemos este dato.</p>
);

export function TarjetaDolar({
  tipo,
  datos,
}: {
  tipo: 'OFICIAL' | 'MEP' | 'CCL';
  datos: Indicadores;
}) {
  const venta = datos.valores.find((v) => v.codigo === `DOLAR_${tipo}_VENTA`);
  const compra = datos.valores.find((v) => v.codigo === `DOLAR_${tipo}_COMPRA`);
  const brecha = tipo === 'MEP' ? datos.brechaMep : tipo === 'CCL' ? datos.brechaCcl : null;

  return (
    <section aria-label={NOMBRES[tipo]} className={TARJETA}>
      <div className="flex items-center justify-between gap-2">
        <Titulo texto={NOMBRES[tipo]} ayuda={tipo} />
        {brecha && (
          <span className="shrink-0 rounded-full bg-gold/10 px-2 py-0.5 text-[11px] font-medium">
            Brecha c/ oficial {formatearPorcentaje(brecha.valor, 0)}
          </span>
        )}
      </div>
      {venta ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] text-muted-foreground">Venta</p>
              <p className="font-display text-2xl font-semibold tabular-nums">
                {formatearMoneda(venta.valor, 'ARS')}
              </p>
            </div>
            {compra && (
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">Compra</p>
                <p className="text-sm font-medium tabular-nums">
                  {formatearMoneda(compra.valor, 'ARS')}
                </p>
              </div>
            )}
          </div>
          <Variacion variacion={venta.variacion} contra="vs. día anterior" />
          <Procedencia valor={venta} />
        </>
      ) : (
        <SinDato />
      )}
    </section>
  );
}

export function TarjetaInflacion({ datos }: { datos: Indicadores }) {
  const ipc = datos.valores.find((v) => v.codigo === 'IPC_MENSUAL');
  const acumulado = datos.ipcAcumuladoAnio;
  return (
    <section aria-label="Inflación" className={TARJETA}>
      <Titulo texto="Inflación" ayuda="INFLACION" />
      {ipc ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] text-muted-foreground">
                En {nombrePeriodo(ipc.fecha.slice(0, 7)).toLowerCase()}
              </p>
              <p className="font-display text-2xl font-semibold tabular-nums">
                {formatearPorcentaje(ipc.valor)}
              </p>
            </div>
            {acumulado && (
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">
                  En el año ({acumulado.meses} meses)
                </p>
                <p className="text-sm font-medium tabular-nums">
                  {formatearPorcentaje(acumulado.valor)}
                </p>
              </div>
            )}
          </div>
          {ipc.anterior && (
            <p className="text-xs text-muted-foreground">
              El mes anterior: {formatearPorcentaje(ipc.anterior.valor)}
            </p>
          )}
          <Procedencia valor={ipc} mensual />
        </>
      ) : (
        <SinDato />
      )}
    </section>
  );
}

/** Riesgo país: último valor en puntos básicos y variación contra el día anterior. */
export function TarjetaRiesgoPais({ datos }: { datos: Indicadores }) {
  const riesgo = datos.valores.find((v) => v.codigo === 'RIESGO_PAIS');
  return (
    <section aria-label="Riesgo país" className={TARJETA}>
      <Titulo texto="Riesgo país" ayuda="RIESGO_PAIS" />
      {riesgo ? (
        <>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {formatearPuntos(riesgo.valor)}
          </p>
          <Variacion variacion={riesgo.variacion} contra="vs. día anterior" />
          <Procedencia valor={riesgo} />
        </>
      ) : (
        <SinDato />
      )}
    </section>
  );
}

/** Canje CCL / MEP: cuánto más caro (o barato) es el CCL que el MEP. */
export function TarjetaCanje({ datos }: { datos: Indicadores }) {
  const canje = datos.canjeCclMep;
  if (!canje) return null;
  return (
    <section aria-label="Canje CCL / MEP" className={TARJETA}>
      <Titulo texto="Canje CCL / MEP" ayuda="CANJE" />
      <p className="font-display text-2xl font-semibold tabular-nums">
        {formatearPorcentaje(canje.valor, 1)}
      </p>
      <p className="text-[11px] leading-tight text-muted-foreground">
        Dato del {fechaCorta(canje.fecha)}
      </p>
    </section>
  );
}
