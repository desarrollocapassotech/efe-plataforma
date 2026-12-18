import type { Periodo } from '@efe/shared/fechas';
import { type CalendarioONs } from '@efe/shared/schemas';
import { CalendarDays } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { cn } from '@/lib/utils';
import { fechaCorta, nombrePeriodo } from '@/lib/fechas-ui';
import { AvisoNoRecomendacion } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import { Termino } from '../components/Termino';
import { conSimbolo } from '../formato';
import { useCalendarioONs } from '../hooks';

type Mes = CalendarioONs['meses'][number];

function MesCobros({ mes }: { mes: Mes }) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{nombrePeriodo(mes.mes as Periodo)}</h2>
        <span className="text-xs text-muted-foreground">
          {mes.pagos.length === 0
            ? 'Sin pagos'
            : `${mes.pagos.length} ${mes.pagos.length === 1 ? 'pago' : 'pagos'}`}
        </span>
      </div>
      {mes.pagos.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {mes.pagos.map((p) => (
            <li key={`${p.ticker}-${p.fecha}`}>
              <Link
                to={`/mas/ons/${p.ticker}`}
                className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-accent"
              >
                <div className="min-w-0">
                  <p className="font-medium">{p.ticker}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.emisor} · {fechaCorta(p.fecha)}
                    {p.monedaPago && ` · ${p.monedaPago === 'MEP' ? 'MEP' : 'cable'}`}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">{conSimbolo(p.total, 'USD')}</p>
                  <p className="text-xs text-muted-foreground">
                    {Number(p.amortizacion) > 0 ? 'Interés y capital' : 'Interés'}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Contenido() {
  const [params, setParams] = useSearchParams();
  const monitor = params.get('vista') === 'MONITOR';
  const consulta = useCalendarioONs(monitor, true);
  const elegir = (valor: boolean) => {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set('vista', 'MONITOR');
    else nuevos.delete('vista');
    setParams(nuevos, { replace: true });
  };

  return (
    <>
      <div role="radiogroup" aria-label="Vista" className="flex gap-2">
        {[
          { valor: false, nombre: 'Todas' },
          { valor: true, nombre: 'Monitor EFE' },
        ].map((o) => (
          <button
            key={o.nombre}
            type="button"
            role="radio"
            aria-checked={o.valor === monitor}
            onClick={() => elegir(o.valor)}
            className={cn(
              'min-h-9 rounded-full border px-3 text-sm transition',
              o.valor === monitor
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-card hover:bg-accent',
            )}
          >
            {o.nombre}
          </button>
        ))}
      </div>

      {consulta.isPending ? (
        <Cargando texto="Cargando el calendario…" forma="tarjetas" filas={3} />
      ) : consulta.isError ? (
        <ErrorCarga
          mensaje="No pudimos cargar el calendario de cobros."
          onReintentar={() => void consulta.refetch()}
        />
      ) : consulta.data.meses.every((m) => m.pagos.length === 0) ? (
        <Vacio
          icono={CalendarDays}
          titulo="No hay pagos en los próximos 12 meses"
          texto="Cuando EFE publique ONs con pagos, los vas a ver acá."
        />
      ) : (
        <Aparecer>
          {consulta.data.meses.map((m) => (
            <MesCobros key={m.mes} mes={m} />
          ))}
        </Aparecer>
      )}
    </>
  );
}

// Calendario de cobros de las ONs (lo que Flor arma a mano en su Excel).
export function CalendarioPage() {
  return (
    <Pagina titulo="Calendario de cobros" volverA="/mas/ons">
      <p className="text-sm text-muted-foreground">
        Qué paga cada ON en los próximos 12 meses, cada 100 de valor nominal.{' '}
        <Termino id="calendario">¿Cómo se lee?</Termino>
      </p>
      <ConAnalizador>
        <Contenido />
      </ConAnalizador>
      <AvisoNoRecomendacion />
    </Pagina>
  );
}
