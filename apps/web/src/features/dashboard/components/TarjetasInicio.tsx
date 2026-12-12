import { esCero, formatearMoneda, type Moneda } from '@efe/shared/dinero';
import { hoy, periodoDe, periodosEntre, sumarPeriodos } from '@efe/shared/fechas';
import { ChevronRight, CreditCard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Esqueleto } from '@/components/Estados';
import { IconoTarjeta } from '@/features/tarjetas/components/IconoTarjeta';
import { useCompromisos, useTarjetas } from '@/features/tarjetas/hooks';
import { nombreDia, nombrePeriodo } from '@/lib/fechas-ui';

/**
 * Tarjetas del mes elegido en Inicio. Mes actual: el próximo resumen a pagar. Mes futuro:
 * lo que hay que pagar ese mes. En los dos casos, las cuotas del mes siguiente si hay.
 * Meses pasados: nada (lo pagado se ve en cada tarjeta).
 */
export function TarjetasInicio({ moneda, periodo }: { moneda: Moneda; periodo: string }) {
  const mesActual = periodoDe(hoy());
  const tarjetas = useTarjetas();
  const activas = tarjetas.data?.filter((t) => !t.archivada) ?? [];
  // Los compromisos arrancan en el mes actual: se piden hasta el mes siguiente al elegido.
  const meses = periodo < mesActual ? 2 : periodosEntre(mesActual, periodo).length + 1;
  const compromisos = useCompromisos(Math.min(Math.max(meses, 2), 36), activas.length > 0);

  if (tarjetas.isPending || periodo < mesActual) return null;
  if (activas.length === 0) {
    return (
      <Link
        to="/tarjetas"
        className="flex items-center gap-3 rounded-xl border border-dashed px-4 py-3 transition hover:bg-accent"
      >
        <CreditCard className="h-5 w-5 text-muted-foreground" />
        <span className="flex-1 text-sm font-medium">¿Usás tarjeta de crédito? Agregala</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
    );
  }

  const cuotasDe = (p: string) =>
    compromisos.data?.periodos
      .find((x) => x.periodo === p)
      ?.totales.find((x) => x.moneda === moneda)?.total;
  const mes = (p: string) => nombrePeriodo(p).toLowerCase();
  const esMesActual = periodo === mesActual;
  const siguiente = sumarPeriodos(periodo, 1);
  const cuotasSiguiente = cuotasDe(siguiente);
  const cuotasDelMes = esMesActual ? undefined : cuotasDe(periodo);

  const proxima = activas
    .map((t) => ({ t, saldo: t.proximoResumen.saldos.find((s) => s.moneda === moneda) }))
    .filter((x) => x.saldo && !esCero(x.saldo.pendiente))
    .sort((a, b) =>
      a.t.proximoResumen.fechaVencimiento < b.t.proximoResumen.fechaVencimiento ? -1 : 1,
    )[0];

  const nadaPorPagar = (
    <p className="text-sm font-medium text-success">
      {esMesActual ? 'Nada por pagar este mes ✓' : `Nada por pagar en ${mes(periodo)} ✓`}
    </p>
  );

  return (
    <section aria-label="Tarjetas" className="space-y-3 rounded-xl border bg-card px-5 py-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Tarjetas</h2>
        <Link to="/tarjetas" className="text-sm font-medium text-primary hover:underline">
          Ver todas
        </Link>
      </div>
      {compromisos.isLoading ? (
        // Mientras llegan las cuotas: un renglón en gris en lugar de un hueco.
        <div className="flex items-center justify-between py-2" aria-hidden>
          <Esqueleto className="h-3.5 w-1/3" />
          <Esqueleto className="h-4 w-20" />
        </div>
      ) : (
        <div className="efe-aparecer space-y-3">
          {esMesActual ? (
            proxima?.saldo ? (
              <Link
                to={`/tarjetas/${proxima.t.id}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-accent"
              >
                <IconoTarjeta tarjeta={proxima.t} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted-foreground">
                    Próximo resumen · vence el{' '}
                    {nombreDia(proxima.t.proximoResumen.fechaVencimiento).toLowerCase()}
                  </span>
                  <span className="block truncate text-sm font-medium">{proxima.t.nombre}</span>
                </span>
                <span className="font-semibold">
                  {formatearMoneda(proxima.saldo.pendiente, moneda, { decimales: 0 })}
                </span>
              </Link>
            ) : (
              nadaPorPagar
            )
          ) : cuotasDelMes && !esCero(cuotasDelMes) ? (
            <Link
              to="/tarjetas/comprometido"
              className="-mx-2 flex items-center justify-between rounded-lg px-2 py-2 transition hover:bg-accent"
            >
              <span className="text-sm font-medium">A pagar en {mes(periodo)}</span>
              <span className="font-semibold">
                {formatearMoneda(cuotasDelMes, moneda, { decimales: 0 })}
              </span>
            </Link>
          ) : (
            compromisos.isSuccess && nadaPorPagar
          )}
          {cuotasSiguiente && !esCero(cuotasSiguiente) && (
            <Link
              to="/tarjetas/comprometido"
              className="-mx-2 flex items-center justify-between rounded-lg px-2 py-2 text-sm transition hover:bg-accent"
            >
              <span className="text-muted-foreground">Cuotas de {mes(siguiente)}</span>
              <span className="font-semibold">
                {formatearMoneda(cuotasSiguiente, moneda, { decimales: 0 })}
              </span>
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
