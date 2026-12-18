import { hoy } from '@efe/shared/fechas';
import {
  ETIQUETAS_GRUPO_CALIFICACION,
  GRUPOS_CALIFICACION,
  grupoCalificacion,
  type GrupoCalificacion,
} from '@efe/shared/renta-fija';
import {
  MONEDAS_PAGO_ON,
  type MonedaEmisionON,
  type MonedaPagoON,
  type ONResumida,
} from '@efe/shared/schemas';
import { CalendarDays, Check, ChevronRight, Landmark, Plus, Scale, Star } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Esqueleto, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion, Consejo } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import type { PuntoCurva } from '../components/CurvaRendimientos';
import { Semaforo } from '../components/Semaforo';
import { Termino } from '../components/Termino';
import {
  conSimbolo,
  enAnios,
  MAX_COMPARAR,
  mesesTexto,
  minimaTexto,
  ordenarONs,
  type OrdenONs,
  plazoTexto,
  porcentaje,
} from '../formato';
import { useONs } from '../hooks';

const CurvaRendimientos = lazy(() => import('../components/CurvaRendimientos'));

type FiltroMoneda = 'TODAS' | MonedaEmisionON;
type FiltroVista = 'TODAS' | 'MONITOR';
type FiltroPago = 'TODAS' | MonedaPagoON;
type FiltroCalificacion = 'TODAS' | GrupoCalificacion;
type Orden = OrdenONs;

const NOMBRE_VISTA: Record<FiltroVista, string> = { TODAS: 'Todas', MONITOR: 'Monitor EFE' };
const NOMBRE_PAGO: Record<FiltroPago, string> = {
  TODAS: 'Todas',
  MEP: 'Pagan en MEP',
  CCL: 'Pagan en cable',
};
const NOMBRE_CALIFICACION: Record<FiltroCalificacion, string> = {
  TODAS: 'Toda calificación',
  ...ETIQUETAS_GRUPO_CALIFICACION,
};

/** Lee un filtro de la URL; si no es una de las opciones disponibles, vuelve a "TODAS". */
function leer<T extends string>(valor: string | null, opciones: readonly T[]): T | 'TODAS' {
  return valor && (opciones as readonly string[]).includes(valor) ? (valor as T) : 'TODAS';
}

const NOMBRE_FILTRO: Record<FiltroMoneda, string> = {
  TODAS: 'Todas',
  USD: 'Dólares',
  DOLAR_LINKED: 'Dólar linked',
  ARS: 'Pesos',
};

const NOMBRE_ORDEN: Record<Orden, string> = {
  TIR: 'Mayor TIR',
  VENCIMIENTO: 'Vencen antes',
  DURATION: 'Menor duration',
};

function Chips<T extends string>({
  etiqueta,
  opciones,
  valor,
  nombres,
  onChange,
}: {
  etiqueta: string;
  opciones: readonly T[];
  valor: T;
  nombres: Record<T, string>;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
    >
      {opciones.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={o === valor}
          onClick={() => onChange(o)}
          className={cn(
            'min-h-9 shrink-0 rounded-full border px-3 text-sm transition',
            o === valor
              ? 'border-primary bg-primary text-primary-foreground'
              : 'bg-card hover:bg-accent',
          )}
        >
          {nombres[o]}
        </button>
      ))}
    </div>
  );
}

function TarjetaON({
  on,
  hoyAR,
  elegida,
  puedeElegir,
  onAlternar,
}: {
  on: ONResumida;
  hoyAR: string;
  elegida: boolean;
  puedeElegir: boolean;
  onAlternar: () => void;
}) {
  const { analisis, precio } = on;
  const minima = minimaTexto(on, precio?.precio);
  return (
    <div className={cn('overflow-hidden rounded-xl border bg-card', elegida && 'border-primary')}>
      <Link to={`/mas/ons/${on.ticker}`} className="block space-y-3 p-4 transition hover:bg-accent">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold">
              {on.ticker}
              {on.enMonitor && (
                <>
                  <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden />
                  <span className="sr-only">, en el monitor de EFE</span>
                </>
              )}
            </p>
            <p className="truncate text-sm text-muted-foreground">{on.emisor.nombre}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-lg font-semibold tabular-nums">{porcentaje(analisis.tir)}</p>
            <p className="text-xs text-muted-foreground">TIR</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <Semaforo clasificacion={on.emisor.clasificacion} />
          <span className="text-right text-muted-foreground">
            {plazoTexto(hoyAR, on.fechaVencimiento)}
          </span>
          <span className="text-muted-foreground">
            Duration {enAnios(analisis.durationModificada)}
          </span>
          <span className="text-right text-muted-foreground">
            {precio
              ? `${conSimbolo(precio.precio, on.monedaEmision)} · ${fechaCorta(precio.fecha)}`
              : 'Sin precio'}
          </span>
          {on.monedaPago && (
            <span className="text-muted-foreground">
              Cobrás en {on.monedaPago === 'MEP' ? 'MEP' : 'cable'}
            </span>
          )}
          {minima && (
            <span className="col-start-2 text-right text-muted-foreground">Mínimo {minima}</span>
          )}
        </div>
        {on.mesesPago.length > 0 && (
          <p className="text-xs text-muted-foreground">Paga en {mesesTexto(on.mesesPago)}</p>
        )}
      </Link>
      <button
        type="button"
        onClick={onAlternar}
        disabled={!elegida && !puedeElegir}
        aria-pressed={elegida}
        className="flex min-h-11 w-full items-center gap-2 border-t px-4 text-sm font-medium text-primary transition hover:bg-accent disabled:text-muted-foreground disabled:hover:bg-transparent"
      >
        {elegida ? (
          <Check className="h-4 w-4" aria-hidden />
        ) : (
          <Plus className="h-4 w-4" aria-hidden />
        )}
        {elegida ? 'Elegida para comparar' : 'Comparar'}
      </button>
    </div>
  );
}

function Listado() {
  const consulta = useONs(true);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [elegidas, setElegidas] = useState<string[]>([]);
  const hoyAR = hoy();

  const ons = useMemo(() => consulta.data ?? [], [consulta.data]);
  const monedas = useMemo(
    () =>
      (['USD', 'DOLAR_LINKED', 'ARS'] as const).filter((m) =>
        ons.some((o) => o.monedaEmision === m),
      ),
    [ons],
  );
  const filtroLeido = params.get('moneda') as FiltroMoneda | null;
  const filtro: FiltroMoneda =
    filtroLeido && (monedas as readonly string[]).includes(filtroLeido) ? filtroLeido : 'TODAS';
  const hayMonitor = ons.some((o) => o.enMonitor);
  const pagos = MONEDAS_PAGO_ON.filter((m) => ons.some((o) => o.monedaPago === m));
  const grupos = GRUPOS_CALIFICACION.filter((g) =>
    ons.some((o) => grupoCalificacion(o.calificacion) === g),
  );
  const vista: FiltroVista = hayMonitor ? leer(params.get('vista'), ['MONITOR'] as const) : 'TODAS';
  const pago: FiltroPago = pagos.length > 1 ? leer(params.get('pago'), pagos) : 'TODAS';
  const calificacion: FiltroCalificacion =
    grupos.length > 1 ? leer(params.get('calificacion'), grupos) : 'TODAS';
  const ordenLeido = params.get('orden') as Orden | null;
  const orden: Orden = ordenLeido && ordenLeido in NOMBRE_ORDEN ? ordenLeido : 'TIR';
  const cambiar = (clave: string, valor: string, porDefecto: string) => {
    const nuevos = new URLSearchParams(params);
    if (valor === porDefecto) nuevos.delete(clave);
    else nuevos.set(clave, valor);
    setParams(nuevos, { replace: true });
  };

  const visibles = ordenarONs(
    ons.filter(
      (o) =>
        (filtro === 'TODAS' || o.monedaEmision === filtro) &&
        (vista === 'TODAS' || o.enMonitor) &&
        (pago === 'TODAS' || o.monedaPago === pago) &&
        (calificacion === 'TODAS' || grupoCalificacion(o.calificacion) === calificacion),
    ),
    orden,
  );
  const filtrando =
    filtro !== 'TODAS' || vista !== 'TODAS' || pago !== 'TODAS' || calificacion !== 'TODAS';

  // La curva va en una sola moneda: en pesos si se filtró por pesos; si no, en dólares.
  const monedaCurva = filtro === 'ARS' ? 'ARS' : 'USD';
  const puntos: PuntoCurva[] = visibles
    .filter((o) => (o.monedaEmision === 'ARS') === (monedaCurva === 'ARS'))
    .filter((o) => o.analisis.tir !== null && o.analisis.durationModificada !== null)
    .map((o) => ({
      ticker: o.ticker,
      emisor: o.emisor.nombre,
      tir: Number(o.analisis.tir),
      duration: Number(o.analisis.durationModificada),
      clasificacion: o.emisor.clasificacion,
    }));

  const alternar = (ticker: string) =>
    setElegidas((prev) =>
      prev.includes(ticker)
        ? prev.filter((t) => t !== ticker)
        : prev.length < MAX_COMPARAR
          ? [...prev, ticker]
          : prev,
    );

  if (consulta.isPending) return <Cargando texto="Cargando las ONs…" forma="tarjetas" filas={3} />;
  if (consulta.isError) {
    return (
      <ErrorCarga
        mensaje="No pudimos cargar las obligaciones negociables."
        onReintentar={() => void consulta.refetch()}
      />
    );
  }
  if (ons.length === 0) {
    return (
      <Vacio
        icono={Landmark}
        titulo="Todavía no hay ONs cargadas"
        texto="Cuando EFE publique las primeras, las vas a ver acá."
      />
    );
  }

  return (
    <Aparecer>
      <Link
        to="/mas/ons/calendario"
        className="flex min-h-12 items-center justify-between gap-3 rounded-xl border bg-card px-4 text-sm font-medium transition hover:bg-accent"
      >
        <span className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary" aria-hidden />
          Calendario de cobros
        </span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
      </Link>

      <div className="space-y-3">
        {hayMonitor && (
          <Chips
            etiqueta="Vista"
            opciones={['TODAS', 'MONITOR'] as FiltroVista[]}
            valor={vista}
            nombres={NOMBRE_VISTA}
            onChange={(v) => cambiar('vista', v, 'TODAS')}
          />
        )}
        {monedas.length > 1 && (
          <Chips
            etiqueta="Moneda"
            opciones={['TODAS', ...monedas] as FiltroMoneda[]}
            valor={filtro}
            nombres={NOMBRE_FILTRO}
            onChange={(v) => cambiar('moneda', v, 'TODAS')}
          />
        )}
        {pagos.length > 1 && (
          <Chips
            etiqueta="Moneda de pago"
            opciones={['TODAS', ...pagos] as FiltroPago[]}
            valor={pago}
            nombres={NOMBRE_PAGO}
            onChange={(v) => cambiar('pago', v, 'TODAS')}
          />
        )}
        {grupos.length > 1 && (
          <Chips
            etiqueta="Calificación"
            opciones={['TODAS', ...grupos] as FiltroCalificacion[]}
            valor={calificacion}
            nombres={NOMBRE_CALIFICACION}
            onChange={(v) => cambiar('calificacion', v, 'TODAS')}
          />
        )}
        <Chips
          etiqueta="Orden"
          opciones={['TIR', 'VENCIMIENTO', 'DURATION'] as Orden[]}
          valor={orden}
          nombres={NOMBRE_ORDEN}
          onChange={(v) => cambiar('orden', v, 'TIR')}
        />
      </div>

      {puntos.length >= 2 && (
        <section className="space-y-2 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">
              <Termino id="curva">Curva de rendimientos</Termino>
            </h2>
            <span className="text-xs text-muted-foreground">
              {monedaCurva === 'USD' ? 'En dólares' : 'En pesos'}
            </span>
          </div>
          <Suspense fallback={<Esqueleto className="h-64 w-full rounded-xl" />}>
            <CurvaRendimientos puntos={puntos} onElegir={(t) => navigate(`/mas/ons/${t}`)} />
          </Suspense>
          <p className="text-xs text-muted-foreground">
            Cada punto es una ON, con el color del semáforo de su empresa. Tocá uno para ver su
            ficha.
            {filtro === 'TODAS' &&
              monedas.includes('ARS') &&
              ' Las de pesos se ven eligiendo Pesos arriba.'}
          </p>
        </section>
      )}

      <Consejo>
        <p>
          Un rendimiento más alto suele venir con más riesgo: de que la empresa no pague, de que
          cueste vender la ON o de que el plazo sea más largo.
        </p>
      </Consejo>

      {vista === 'MONITOR' && (
        <p className="text-sm text-muted-foreground">
          Las ONs que sigue el equipo de EFE. <Termino id="monitor">¿Qué es el monitor?</Termino>
        </p>
      )}
      {filtrando && visibles.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {visibles.length} de {ons.length} ONs
        </p>
      )}

      {visibles.length === 0 ? (
        <Vacio icono={Landmark} titulo="No hay ONs con este filtro" />
      ) : (
        <div className="space-y-3">
          {visibles.map((o) => (
            <TarjetaON
              key={o.ticker}
              on={o}
              hoyAR={hoyAR}
              elegida={elegidas.includes(o.ticker)}
              puedeElegir={elegidas.length < MAX_COMPARAR}
              onAlternar={() => alternar(o.ticker)}
            />
          ))}
        </div>
      )}

      <AvisoNoRecomendacion />

      {elegidas.length > 0 && (
        <div className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-24 z-40 lg:bottom-8 lg:left-auto lg:right-28 lg:w-80">
          <Button
            className="h-14 w-full justify-between rounded-xl shadow-lg"
            disabled={elegidas.length < 2}
            onClick={() => navigate(`/mas/ons/comparar?t=${elegidas.join(',')}`)}
          >
            <span className="flex items-center gap-2">
              <Scale className="h-5 w-5" aria-hidden />
              {elegidas.length < 2 ? 'Elegí otra para comparar' : `Comparar ${elegidas.length}`}
            </span>
            <ChevronRight className="h-5 w-5" aria-hidden />
          </Button>
        </div>
      )}
    </Aparecer>
  );
}

// Analizador de obligaciones negociables (Etapa 3, módulo 2). Plan Premium.
export function ObligacionesPage() {
  return (
    <Pagina titulo="Obligaciones negociables" volverA="/mas">
      <p className="text-sm text-muted-foreground">
        Bonos de empresas argentinas: cuánto rinden, cuándo pagan y qué tan sólida es la empresa.{' '}
        <Termino id="on">¿Qué es una ON?</Termino>
      </p>
      <ConAnalizador>
        <Listado />
      </ConAnalizador>
    </Pagina>
  );
}
