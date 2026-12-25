import { hoy } from '@efe/shared/fechas';
import {
  ETIQUETAS_FRECUENCIA_ON,
  ETIQUETAS_LEY_ON,
  ETIQUETAS_MONEDA_EMISION_ON,
  type ONResumida,
} from '@efe/shared/schemas';
import { Scale } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { fechaCorta } from '@/lib/fechas-ui';
import { AvisoNoRecomendacion, Consejo } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import { Semaforo } from '../components/Semaforo';
import { Termino } from '../components/Termino';
import { conSimbolo, enAnios, MAX_COMPARAR, plazoTexto, porcentaje, tickersDe } from '../formato';
import { useONs } from '../hooks';

interface FilaComparacion {
  etiqueta: ReactNode;
  valor: (on: ONResumida) => ReactNode;
}

function filas(hoyAR: string): FilaComparacion[] {
  return [
    { etiqueta: 'Empresa', valor: (o) => o.emisor.nombre },
    {
      etiqueta: <Termino id="semaforo">Semáforo</Termino>,
      valor: (o) => <Semaforo clasificacion={o.emisor.clasificacion} />,
    },
    {
      etiqueta: <Termino id="tir">Rinde por año</Termino>,
      valor: (o) => porcentaje(o.analisis.tir),
    },
    {
      etiqueta: <Termino id="duration">Duration</Termino>,
      valor: (o) => enAnios(o.analisis.durationModificada),
    },
    {
      etiqueta: 'Vencimiento',
      valor: (o) => (
        <>
          {fechaCorta(o.fechaVencimiento)}
          <span className="block text-xs font-normal text-muted-foreground">
            {plazoTexto(hoyAR, o.fechaVencimiento)}
          </span>
        </>
      ),
    },
    {
      etiqueta: 'Precio',
      valor: (o) =>
        o.precio ? (
          <>
            {conSimbolo(o.precio.precio, o.monedaEmision)}
            <span className="block text-xs font-normal text-muted-foreground">
              {fechaCorta(o.precio.fecha)}
            </span>
          </>
        ) : (
          'Sin precio'
        ),
    },
    {
      etiqueta: <Termino id="paridad">Paridad</Termino>,
      valor: (o) => porcentaje(o.analisis.paridad),
    },
    { etiqueta: 'Moneda', valor: (o) => ETIQUETAS_MONEDA_EMISION_ON[o.monedaEmision] },
    { etiqueta: <Termino id="ley">Ley</Termino>, valor: (o) => ETIQUETAS_LEY_ON[o.ley] },
    {
      etiqueta: 'Tasa',
      valor: (o) => (o.tipoTasa === 'CERO_CUPON' ? 'Cero cupón' : `${porcentaje(o.tasaAnual)}`),
    },
    { etiqueta: 'Pagos', valor: (o) => ETIQUETAS_FRECUENCIA_ON[o.frecuencia] },
    {
      etiqueta: 'Próximo pago',
      valor: (o) => (o.analisis.proximoPago ? fechaCorta(o.analisis.proximoPago.fecha) : '—'),
    },
    { etiqueta: 'Calificación', valor: (o) => o.calificacion ?? 'Sin dato' },
  ];
}

function Comparacion({ tickers }: { tickers: string[] }) {
  const consulta = useONs(true);
  const hoyAR = hoy();
  if (consulta.isPending) return <Cargando texto="Cargando…" forma="lista" filas={6} />;
  if (consulta.isError) {
    return (
      <ErrorCarga
        mensaje="No pudimos cargar las ONs."
        onReintentar={() => void consulta.refetch()}
      />
    );
  }
  const ons = tickers
    .map((t) => consulta.data.find((o) => o.ticker === t))
    .filter((o): o is ONResumida => o !== undefined);

  if (ons.length < 2) {
    return (
      <Vacio
        icono={Scale}
        titulo="Elegí al menos dos ONs"
        texto={`Desde el listado podés elegir hasta ${MAX_COMPARAR} para verlas lado a lado.`}
        accion={
          <Button asChild variant="outline">
            <Link to="/mas/ons">Ir al listado</Link>
          </Button>
        }
      />
    );
  }

  const monedasDistintas =
    new Set(ons.map((o) => (o.monedaEmision === 'ARS' ? 'ARS' : 'USD'))).size > 1;
  const columnas = ons.length === 3 ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <Aparecer>
      <div className={`grid ${columnas} gap-2`}>
        {ons.map((o) => (
          <Link
            key={o.ticker}
            to={`/mas/ons/${o.ticker}`}
            className="rounded-lg border bg-card p-2 text-center font-semibold transition hover:bg-accent"
          >
            {o.ticker}
          </Link>
        ))}
      </div>

      {monedasDistintas && (
        <Consejo>
          <p>
            Estás comparando ONs en pesos y en dólares: sus rendimientos no se pueden comparar
            directamente, porque cada uno está en su moneda.
          </p>
        </Consejo>
      )}

      <dl className="divide-y rounded-xl border bg-card">
        {filas(hoyAR).map((f, i) => (
          <div key={i} className="space-y-1.5 px-3 py-3">
            <dt className="text-xs text-muted-foreground">{f.etiqueta}</dt>
            <dd className={`grid ${columnas} gap-2 text-sm font-medium tabular-nums`}>
              {ons.map((o) => (
                <span key={o.ticker} className="min-w-0 break-words">
                  {f.valor(o)}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>

      <Consejo>
        <p>
          Si una rinde bastante más que otra con un plazo parecido, mirá el semáforo: la diferencia
          suele ser el riesgo de la empresa o qué tan fácil es venderla.
        </p>
      </Consejo>
      <AvisoNoRecomendacion />
    </Aparecer>
  );
}

// Dos o tres ONs lado a lado.
export function CompararPage() {
  const [params] = useSearchParams();
  const tickers = tickersDe(params.get('t'));
  return (
    <Pagina titulo="Comparar ONs" volverA="/mas/ons">
      <ConAnalizador>
        <Comparacion tickers={tickers} />
      </ConAnalizador>
    </Pagina>
  );
}
