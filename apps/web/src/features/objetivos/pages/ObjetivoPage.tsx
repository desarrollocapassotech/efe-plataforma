import { aString2Decimales, comparar, formatearMoneda, sumar } from '@efe/shared/dinero';
import { hoy, periodoDe } from '@efe/shared/fechas';
import type { Aporte } from '@efe/shared/schemas';
import { Flag, MapPin, PiggyBank, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CurrencyAmount } from '@/components/CurrencyAmount';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { Confirmacion } from '@/components/ui/confirmacion';
import { diaYMes, fechaCorta, nombrePeriodo } from '@/lib/fechas-ui';
import { porcentajeRedondo } from '@/lib/formato';
import { AportePanel } from '../components/AportePanel';
import { ObjetivoPanel } from '../components/ObjetivoPanel';
import {
  BarraAvance,
  EstadoObjetivo,
  textoEstimacion,
  textoPorcentaje,
} from '../components/TarjetaObjetivo';
import {
  useActualizarAporte,
  useActualizarObjetivo,
  useAporteSugerido,
  useBorrarAporte,
  useObjetivo,
} from '../hooks';

const fechaLarga = (f: string) =>
  `${diaYMes(Number(f.slice(8)), Number(f.slice(5, 7)))} de ${f.slice(0, 4)}`;

/** Detalle de un objetivo: avance, cuánto aportar, historial y el botón "Aportar". */
export function ObjetivoPage() {
  const { id = '' } = useParams();
  const objetivo = useObjetivo(id);
  const borrar = useBorrarAporte();
  const [aportar, setAportar] = useState(false);
  const [editar, setEditar] = useState(false);
  const [aBorrar, setABorrar] = useState<Aporte | null>(null);
  const [terminar, setTerminar] = useState(false);
  const [aMarcar, setAMarcar] = useState<Aporte | null>(null);
  const actualizarAporte = useActualizarAporte();
  const actualizar = useActualizarObjetivo();
  const o = objetivo.data;
  const sugerido = useAporteSugerido(o, hoy());
  const mesActual = periodoDe(hoy());
  const aportadoEsteMes = o
    ? aString2Decimales(
        sumar(
          0,
          ...o.aportes
            .filter((a) => !a.ahorroPrevio && periodoDe(a.fecha) === mesActual)
            .map((a) => a.monto),
        ),
      )
    : null;

  const confirmarTerminar = async () => {
    if (!o) return;
    try {
      await actualizar.mutateAsync({ id, datos: { estado: 'CUMPLIDO' } });
      const llego = o.avance.porcentaje !== null && comparar(o.avance.porcentaje, 100) >= 0;
      toast.success(llego ? '¡Felicitaciones! 🎉' : 'Objetivo terminado');
      setTerminar(false);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const confirmarMarcar = async () => {
    if (!aMarcar) return;
    try {
      await actualizarAporte.mutateAsync({
        id,
        aporteId: aMarcar.id,
        datos: { ahorroPrevio: !aMarcar.ahorroPrevio },
      });
      toast.success(aMarcar.ahorroPrevio ? 'Ahora cuenta en su mes' : 'Marcado como ahorro previo');
      setAMarcar(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const confirmarBorrar = async () => {
    if (!aBorrar) return;
    try {
      await borrar.mutateAsync({ id, aporteId: aBorrar.id });
      toast.success('Aporte eliminado');
      setABorrar(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Pagina
      titulo={o?.nombre ?? 'Objetivo'}
      volverA="/objetivos"
      accion={
        o && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Editar objetivo"
            onClick={() => setEditar(true)}
          >
            <Pencil />
          </Button>
        )
      }
    >
      {objetivo.isPending ? (
        <Cargando forma="detalle" />
      ) : objetivo.isError || !o ? (
        <ErrorCarga
          mensaje={objetivo.error?.message}
          onReintentar={() => void objetivo.refetch()}
        />
      ) : (
        <Aparecer>
          <section className="space-y-4 rounded-xl bg-primary px-5 py-5 text-primary-foreground">
            <div className="flex items-center gap-3">
              <span className="text-4xl" aria-hidden>
                {o.icono ?? '🎯'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm opacity-80">Llevás ahorrado</p>
                <p className="font-display text-3xl font-semibold">
                  {formatearMoneda(o.avance.acumulado, o.moneda, { decimales: 0 })}
                </p>
              </div>
              {o.avance.porcentaje !== null && (
                <p className="text-2xl font-semibold">{porcentajeRedondo(o.avance.porcentaje)}</p>
              )}
            </div>
            {o.avance.porcentaje !== null && o.montoObjetivo !== null && (
              <>
                <BarraAvance
                  porcentaje={o.avance.porcentaje}
                  className="bg-primary-foreground/20"
                />
                <p className="text-sm opacity-90">
                  Meta: {formatearMoneda(o.montoObjetivo, o.moneda, { decimales: 0 })}
                  {o.fechaObjetivo && ` para el ${fechaLarga(o.fechaObjetivo)}`}
                </p>
              </>
            )}
            {o.porcentajeIngresos && (
              <p className="text-sm opacity-90">
                Le asignás el {textoPorcentaje(o.porcentajeIngresos)} de tus ingresos
              </p>
            )}
            {o.ubicacion && (
              <p className="flex items-center gap-1.5 text-sm opacity-90">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                Lo tenés en {o.ubicacion}
              </p>
            )}
          </section>

          <section className="space-y-3 rounded-xl border bg-card px-5 py-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">¿Cómo venís?</h2>
              <EstadoObjetivo objetivo={o} />
            </div>
            {o.avance.faltante !== null && comparar(o.avance.faltante, 0) === 0 ? (
              <p>¡Llegaste a la meta! 🎉</p>
            ) : (
              <ul className="space-y-2 text-muted-foreground">
                {sugerido && (
                  <li>
                    {aportadoEsteMes && comparar(aportadoEsteMes, 0) > 0 ? (
                      <>
                        Este mes aportaste{' '}
                        <strong className="text-foreground">
                          {formatearMoneda(aportadoEsteMes, o.moneda, { decimales: 0 })}
                        </strong>{' '}
                        de {formatearMoneda(sugerido.monto, o.moneda, { decimales: 0 })}.
                      </>
                    ) : (
                      <>
                        Este mes te toca{' '}
                        <strong className="text-foreground">
                          {formatearMoneda(sugerido.monto, o.moneda, { decimales: 0 })}
                        </strong>{' '}
                        ({textoPorcentaje(sugerido.porcentaje)} de tus ingresos).
                      </>
                    )}
                  </li>
                )}
                {o.avance.faltante !== null && (
                  <li>
                    Te faltan{' '}
                    <strong className="text-foreground">
                      {formatearMoneda(o.avance.faltante, o.moneda, { decimales: 0 })}
                    </strong>
                    .
                  </li>
                )}
                {o.avance.aporteMensualSugerido && (
                  <li>
                    Para llegar a tiempo, aportá{' '}
                    <strong className="text-foreground">
                      {formatearMoneda(o.avance.aporteMensualSugerido, o.moneda, { decimales: 0 })}{' '}
                      por mes
                    </strong>
                    {o.avance.mesesRestantes
                      ? ` durante ${o.avance.mesesRestantes} ${o.avance.mesesRestantes === 1 ? 'mes' : 'meses'}`
                      : ''}
                    .
                  </li>
                )}
                {o.avance.aporteMensualSugerido && o.fechaObjetivo && (
                  <li className="text-xs">
                    Si el aporte mensual es demasiado alto, podés cambiar la fecha del objetivo.
                  </li>
                )}
                {textoEstimacion(o) && <li>{textoEstimacion(o)}</li>}
              </ul>
            )}
          </section>

          {o.estado !== 'ARCHIVADO' && (
            <div className="space-y-2">
              <Button size="lg" className="w-full" onClick={() => setAportar(true)}>
                <Plus /> Aportar
              </Button>
              {o.estado === 'ACTIVO' && (
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full"
                  onClick={() => setTerminar(true)}
                >
                  <Flag /> Dar por terminado
                </Button>
              )}
            </div>
          )}

          <section className="space-y-2">
            <h2 className="px-1 text-sm font-semibold text-muted-foreground">Aportes</h2>
            {o.aportes.length > 0 && (
              <p className="px-1 text-xs text-muted-foreground">
                Si un aporte era plata que ya tenías de antes, tocalo para que no se descuente del
                mes.
              </p>
            )}
            {o.aportes.length === 0 ? (
              <Vacio icono={PiggyBank} titulo="Todavía no aportaste" />
            ) : (
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {o.aportes.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-1 pl-1 pr-4">
                    {/* Tocar el aporte permite marcarlo (o no) como ahorro previo. */}
                    <button
                      type="button"
                      className="min-w-0 flex-1 rounded-md px-3 py-2 text-left transition hover:bg-accent disabled:hover:bg-transparent"
                      onClick={() => setAMarcar(a)}
                      disabled={a.monto.startsWith('-')}
                    >
                      <span className="block truncate font-medium">
                        {a.nota || (a.monto.startsWith('-') ? 'Retiro' : 'Aporte')}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {fechaCorta(a.fecha)}
                        {a.ahorroPrevio && ' · Ahorro previo'}
                      </span>
                    </button>
                    <CurrencyAmount
                      valor={a.monto}
                      moneda={o.moneda}
                      colorearNegativo
                      className="font-semibold"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar aporte"
                      onClick={() => setABorrar(a)}
                    >
                      <Trash2 className="text-muted-foreground" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <AportePanel abierto={aportar} onCerrar={() => setAportar(false)} objetivo={o} />
          <ObjetivoPanel abierto={editar} onCerrar={() => setEditar(false)} objetivo={o} />
        </Aparecer>
      )}
      {o && (
        <Confirmacion
          abierta={terminar}
          onAbiertaChange={setTerminar}
          titulo={`¿Dar por terminado "${o.nombre}"?`}
          mensaje="Lo que juntaste queda guardado y el objetivo pasa a Terminados. Si cambiás de idea, lo podés volver a activar."
          textoConfirmar="Dar por terminado"
          cargando={actualizar.isPending}
          onConfirmar={() => void confirmarTerminar()}
        />
      )}
      <Confirmacion
        abierta={aMarcar !== null}
        onAbiertaChange={(a) => !a && setAMarcar(null)}
        titulo={aMarcar?.ahorroPrevio ? '¿Contarlo en su mes?' : '¿Lo tenías ahorrado de antes?'}
        mensaje={
          aMarcar?.ahorroPrevio
            ? `Vuelve a contar como puesto en ${aMarcar ? nombrePeriodo(periodoDe(aMarcar.fecha)).toLowerCase() : ''} y se descuenta de lo que te quedaba ese mes.`
            : 'Lo marcamos como ahorro previo: sigue sumando al objetivo, pero no se descuenta de lo que te queda en el mes.'
        }
        textoConfirmar={aMarcar?.ahorroPrevio ? 'Contarlo en su mes' : 'Es ahorro previo'}
        cargando={actualizarAporte.isPending}
        onConfirmar={() => void confirmarMarcar()}
      />
      <Confirmacion
        abierta={aBorrar !== null}
        onAbiertaChange={(a) => !a && setABorrar(null)}
        titulo="¿Eliminar este aporte?"
        mensaje="El avance del objetivo se recalcula sin él."
        textoConfirmar="Eliminar"
        destructiva
        cargando={borrar.isPending}
        onConfirmar={() => void confirmarBorrar()}
      />
    </Pagina>
  );
}
