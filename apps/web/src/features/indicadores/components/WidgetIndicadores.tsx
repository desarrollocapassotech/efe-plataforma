import { formatearMoneda } from '@efe/shared/dinero';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Esqueleto } from '@/components/Estados';
import { formatearPorcentaje, formatearPuntos } from '../formato';
import { useIndicadores } from '../hooks';
import type { ClaveAyuda } from '../ayudas';
import { InfoAyuda } from './InfoAyuda';

interface Dato {
  clave: ClaveAyuda;
  nombre: string;
  valor: string;
  detalle?: ReactNode;
}

/**
 * "Datos económicos" en Inicio: dólar oficial, MEP y CCL (con la brecha), canje CCL/MEP,
 * riesgo país e inflación acumulada del año. Cada dato tiene su ícono de información.
 */
export function WidgetIndicadores() {
  const { data, isPending } = useIndicadores();
  // Un div (no section) para que, al llegar los datos, el bloque se monte de nuevo y entre
  // con el fundido.
  if (isPending) return <EsqueletoIndicadores />;
  if (!data || data.valores.length === 0) return null;
  const de = (codigo: string) => data.valores.find((v) => v.codigo === codigo);
  const pesos = (valor: string) => formatearMoneda(valor, 'ARS', { decimales: 0 });
  const oficial = de('DOLAR_OFICIAL_VENTA');
  const mep = de('DOLAR_MEP_VENTA');
  const ccl = de('DOLAR_CCL_VENTA');
  const riesgo = de('RIESGO_PAIS');
  const acumulado = data.ipcAcumuladoAnio;
  const brechaTexto = (b: { valor: string } | null) =>
    b ? `Brecha con dólar oficial: ${formatearPorcentaje(b.valor, 1)}` : undefined;

  const datos = [
    oficial && { clave: 'OFICIAL', nombre: 'Dólar oficial', valor: pesos(oficial.valor) },
    mep && {
      clave: 'MEP',
      nombre: 'Dólar MEP',
      valor: pesos(mep.valor),
      detalle: brechaTexto(data.brechaMep),
    },
    ccl && {
      clave: 'CCL',
      nombre: 'Dólar CCL',
      valor: pesos(ccl.valor),
      detalle: brechaTexto(data.brechaCcl),
    },
    data.canjeCclMep && {
      clave: 'CANJE',
      nombre: 'Canje CCL / MEP',
      valor: formatearPorcentaje(data.canjeCclMep.valor, 1),
    },
    riesgo && {
      clave: 'RIESGO_PAIS',
      nombre: 'Riesgo país',
      valor: formatearPuntos(riesgo.valor),
    },
    acumulado && {
      clave: 'INFLACION',
      nombre: `Inflación ${acumulado.fecha.slice(0, 4)}`,
      valor: formatearPorcentaje(acumulado.valor),
      detalle: `Acumulada en ${acumulado.meses} ${acumulado.meses === 1 ? 'mes' : 'meses'}`,
    },
  ].filter(Boolean) as Dato[];

  return (
    <section
      aria-label="Datos económicos"
      className="efe-aparecer space-y-3 rounded-xl border bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Datos económicos</h2>
        <Link
          to="/indicadores"
          className="-mr-2 inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          Ver más
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {datos.map((d) => (
          <div key={d.clave} className="flex min-w-0 flex-col rounded-lg bg-muted/60 px-3 py-2.5">
            <dt className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
              <span className="truncate">{d.nombre}</span>
              <InfoAyuda clave={d.clave} />
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold tabular-nums sm:text-xl">
              {d.valor}
            </dd>
            {d.detalle && (
              <dd className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
                {d.detalle}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}

/** "Datos económicos" mientras cargan: la misma grilla, en gris. */
export function EsqueletoIndicadores() {
  return (
    <div aria-hidden className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <Esqueleto className="h-4 w-36" />
        <Esqueleto className="h-3.5 w-14" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2 rounded-lg bg-muted/60 px-3 py-2.5">
            <Esqueleto className="h-3 w-2/3 bg-background/70" />
            <Esqueleto className="h-5 w-3/4 bg-background/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
