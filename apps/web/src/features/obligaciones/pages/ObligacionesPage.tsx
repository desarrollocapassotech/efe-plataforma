import { hoy } from '@efe/shared/fechas';
import {
  describirCuando,
  ETIQUETAS_GRUPO_CALIFICACION,
  ETIQUETAS_NIVEL_LIQUIDEZ,
  ETIQUETAS_NIVEL_PARIDAD,
  GRUPOS_CALIFICACION,
  grupoCalificacion,
  NIVELES_LIQUIDEZ,
  NIVELES_PARIDAD,
  nivelLiquidez,
  nivelParidad,
  type GrupoCalificacion,
  type NivelLiquidez,
  type NivelParidad,
} from '@efe/shared/renta-fija';
import {
  LEYES_ON,
  type LeyON,
  MONEDAS_PAGO_ON,
  type MonedaEmisionON,
  type MonedaPagoON,
  type ONResumida,
} from '@efe/shared/schemas';
import {
  CalendarDays,
  ChartScatter,
  Check,
  ChevronRight,
  Clock,
  Landmark,
  ListFilter,
  Plus,
  Scale,
  Search,
  Star,
  X,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Ayuda } from '@/components/Ayuda';
import { Aparecer, Cargando, ErrorCarga, Esqueleto, Vacio } from '@/components/Estados';
import { BarraFija, Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/ui/panel';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import type { PuntoCurva } from '../components/CurvaRendimientos';
import { FiltrosONs, type GrupoFiltro } from '../components/FiltrosONs';
import { LeyYPago, LiquidezEtiquetas, montoEn, ParidadEtiqueta } from '../components/IndicadoresON';
import { ayudaDe, Termino } from '../components/Termino';
import {
  aniosHasta,
  cuandoCorto,
  MAX_COMPARAR,
  ordenarONs,
  type OrdenONs,
  porcentaje,
} from '../formato';
import { useONs, usePreciosActualizados } from '../hooks';

const CurvaRendimientos = lazy(() => import('../components/CurvaRendimientos'));

type FiltroMoneda = 'TODAS' | MonedaEmisionON;
type FiltroVista = 'TODAS' | 'MONITOR';
type FiltroPago = 'TODAS' | MonedaPagoON;
type FiltroCalificacion = 'TODAS' | GrupoCalificacion;
type FiltroLey = 'TODAS' | LeyON;
type FiltroParidad = 'TODAS' | NivelParidad;
type FiltroLiquidez = 'TODAS' | NivelLiquidez;
type Orden = OrdenONs;

/** Rendimientos en dólares fuera de este rango no se dibujan: aplastaban el gráfico. */
const TIR_MIN_CURVA = 0;
const TIR_MAX_CURVA = 20;

const NOMBRE_VISTA: Record<FiltroVista, string> = { TODAS: 'Todas', MONITOR: 'Monitor EFE' };
const NOMBRE_PAGO: Record<FiltroPago, string> = {
  TODAS: 'Cualquiera',
  MEP: 'Dólar MEP',
  CCL: 'Dólar cable',
};
const NOMBRE_CALIFICACION: Record<FiltroCalificacion, string> = {
  TODAS: 'Cualquiera',
  ...ETIQUETAS_GRUPO_CALIFICACION,
};
const NOMBRE_MONEDA: Record<FiltroMoneda, string> = {
  TODAS: 'Todas',
  USD: 'Dólares',
  DOLAR_LINKED: 'Dólar linked',
  ARS: 'Pesos',
};
const NOMBRE_ORDEN: Record<Orden, string> = {
  TIR: 'Mayor TIR',
  VENCIMIENTO: 'Vencen antes',
  PARIDAD: 'Paridad más baja',
  VOLUMEN: 'Más volumen',
  DURATION: 'Duration más corta',
};
const NOMBRE_LEY: Record<FiltroLey, string> = {
  TODAS: 'Cualquiera',
  ARGENTINA: 'Argentina',
  NUEVA_YORK: 'Nueva York',
  OTRA: 'Otra',
};
const NOMBRE_PARIDAD: Record<FiltroParidad, string> = {
  TODAS: 'Cualquiera',
  ...ETIQUETAS_NIVEL_PARIDAD,
};
const NOMBRE_LIQUIDEZ: Record<FiltroLiquidez, string> = {
  TODAS: 'Cualquiera',
  ...ETIQUETAS_NIVEL_LIQUIDEZ,
};
/** Nivel de liquidez en dólares de una ON, con el volumen de su último precio. */
const liquidezDe = (o: ONResumida) => nivelLiquidez(montoEn(o.precio, 'USD'), 'USD');

/** Lee un filtro de la URL; si no es una de las opciones disponibles, vuelve a "TODAS". */
function leer<T extends string>(valor: string | null, opciones: readonly T[]): T | 'TODAS' {
  return valor && (opciones as readonly string[]).includes(valor) ? (valor as T) : 'TODAS';
}

/** Para buscar sin importar mayúsculas ni tildes. */
const normalizar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

function opciones<T extends string>(valores: readonly T[], nombres: Record<T, string>) {
  return valores.map((v) => ({ valor: v, nombre: nombres[v] }));
}

/** Color de la barrita de la izquierda: el semáforo de EFE sobre la empresa. */
const BARRA_SEMAFORO = {
  VERDE: 'bg-success',
  AMARILLO: 'bg-warning',
  ROJO: 'bg-destructive',
} as const;

/**
 * Una fila del listado, como la tabla de referencia de Elías pero pensada para el celular:
 * toda la fila abre la ficha (salvo el botón de comparar).
 */
function TarjetaON({
  on,
  elegida,
  puedeElegir,
  onAlternar,
}: {
  on: ONResumida;
  elegida: boolean;
  puedeElegir: boolean;
  onAlternar: () => void;
}) {
  const { analisis, precio } = on;
  const c = on.emisor.clasificacion;
  return (
    <div
      className={cn('flex overflow-hidden rounded-xl border bg-card', elegida && 'border-primary')}
    >
      <span
        className={cn('w-1.5 shrink-0', c ? BARRA_SEMAFORO[c] : 'bg-muted')}
        aria-hidden
        title="Semáforo de EFE sobre la empresa"
      />
      <div className="min-w-0 flex-1">
        <Link
          to={`/mas/ons/${on.ticker}`}
          className="block space-y-3 p-4 pb-3 transition hover:bg-accent"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-semibold leading-snug">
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
              {analisis.tir !== null ? (
                <>
                  <p className="text-xl font-semibold tabular-nums leading-tight text-primary">
                    {porcentaje(analisis.tir)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    TIR por año
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Sin precio</p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-[auto_1fr] items-end gap-x-4">
            <div className="text-xs">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Vence</p>
              <p className="font-medium tabular-nums">{fechaCorta(on.fechaVencimiento)}</p>
            </div>
            <LeyYPago on={on} />
          </div>
          {(analisis.paridad !== null ||
            precio?.montoOperado != null ||
            precio?.montoOperadoPesos != null) && (
            <div className="flex flex-wrap gap-1.5">
              <ParidadEtiqueta paridad={analisis.paridad} />
              <LiquidezEtiquetas precio={precio} />
            </div>
          )}
        </Link>
        <div className="flex min-h-11 items-center justify-between gap-3 border-t pl-4 text-xs">
          <span className="min-w-0 truncate text-muted-foreground">
            Calificación{' '}
            <span className="font-medium text-foreground">{on.calificacion ?? 'sin dato'}</span>
          </span>
          <button
            type="button"
            onClick={onAlternar}
            disabled={!elegida && !puedeElegir}
            aria-pressed={elegida}
            className="flex min-h-11 shrink-0 items-center gap-1.5 px-4 text-sm font-medium text-primary transition hover:bg-accent disabled:text-muted-foreground disabled:hover:bg-transparent"
          >
            {elegida ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <Plus className="h-4 w-4" aria-hidden />
            )}
            {elegida ? 'Elegida' : 'Comparar'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Listado() {
  const consulta = useONs(true);
  const actualizados = usePreciosActualizados(true);
  const ultima = actualizados.data?.ultimaActualizacion;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [verFiltros, setVerFiltros] = useState(false);
  const [verCurva, setVerCurva] = useState(false);
  const hoyAR = hoy();

  const ons = useMemo(() => consulta.data ?? [], [consulta.data]);
  const monedas = useMemo(
    () =>
      (['USD', 'DOLAR_LINKED', 'ARS'] as const).filter((m) =>
        ons.some((o) => o.monedaEmision === m),
      ),
    [ons],
  );
  const hayMonitor = ons.some((o) => o.enMonitor);
  const pagos = MONEDAS_PAGO_ON.filter((m) => ons.some((o) => o.monedaPago === m));
  const grupos = GRUPOS_CALIFICACION.filter((g) =>
    ons.some((o) => grupoCalificacion(o.calificacion) === g),
  );
  const leyes = LEYES_ON.filter((l) => ons.some((o) => o.ley === l));
  const paridades = NIVELES_PARIDAD.filter((n) =>
    ons.some((o) => nivelParidad(o.analisis.paridad) === n),
  );
  const liquideces = NIVELES_LIQUIDEZ.filter((n) => ons.some((o) => liquidezDe(o) === n));

  const moneda: FiltroMoneda = monedas.length > 1 ? leer(params.get('moneda'), monedas) : 'TODAS';
  const vista: FiltroVista = hayMonitor ? leer(params.get('vista'), ['MONITOR'] as const) : 'TODAS';
  const pago: FiltroPago = pagos.length > 1 ? leer(params.get('pago'), pagos) : 'TODAS';
  const calificacion: FiltroCalificacion =
    grupos.length > 1 ? leer(params.get('calificacion'), grupos) : 'TODAS';
  const ley: FiltroLey = leyes.length > 1 ? leer(params.get('ley'), leyes) : 'TODAS';
  const paridad: FiltroParidad =
    paridades.length > 1 ? leer(params.get('paridad'), paridades) : 'TODAS';
  const liquidez: FiltroLiquidez =
    liquideces.length > 1 ? leer(params.get('liquidez'), liquideces) : 'TODAS';
  const ordenLeido = params.get('orden') as Orden | null;
  const orden: Orden = ordenLeido && ordenLeido in NOMBRE_ORDEN ? ordenLeido : 'TIR';
  const busqueda = params.get('q') ?? '';

  const cambiar = (clave: string, valor: string, porDefecto: string) => {
    const nuevos = new URLSearchParams(params);
    if (valor === porDefecto) nuevos.delete(clave);
    else nuevos.set(clave, valor);
    setParams(nuevos, { replace: true });
  };
  const limpiar = () => {
    const nuevos = new URLSearchParams();
    if (busqueda) nuevos.set('q', busqueda);
    setParams(nuevos, { replace: true });
  };

  const texto = normalizar(busqueda);
  const visibles = ordenarONs(
    ons.filter(
      (o) =>
        (texto === '' ||
          normalizar(o.ticker).includes(texto) ||
          normalizar(o.emisor.nombre).includes(texto)) &&
        (moneda === 'TODAS' || o.monedaEmision === moneda) &&
        (vista === 'TODAS' || o.enMonitor) &&
        (pago === 'TODAS' || o.monedaPago === pago) &&
        (calificacion === 'TODAS' || grupoCalificacion(o.calificacion) === calificacion) &&
        (ley === 'TODAS' || o.ley === ley) &&
        (paridad === 'TODAS' || nivelParidad(o.analisis.paridad) === paridad) &&
        (liquidez === 'TODAS' || liquidezDe(o) === liquidez),
    ),
    orden,
  );

  // Filtros activos, para mostrarlos como chips que se sacan con un toque.
  const activos = [
    vista !== 'TODAS' && { clave: 'vista', texto: NOMBRE_VISTA[vista], porDefecto: 'TODAS' },
    moneda !== 'TODAS' && { clave: 'moneda', texto: NOMBRE_MONEDA[moneda], porDefecto: 'TODAS' },
    pago !== 'TODAS' && {
      clave: 'pago',
      texto: `Cobrás en ${NOMBRE_PAGO[pago].toLowerCase()}`,
      porDefecto: 'TODAS',
    },
    calificacion !== 'TODAS' && {
      clave: 'calificacion',
      texto: `Calificación ${NOMBRE_CALIFICACION[calificacion]}`,
      porDefecto: 'TODAS',
    },
    ley !== 'TODAS' && { clave: 'ley', texto: `Ley ${NOMBRE_LEY[ley]}`, porDefecto: 'TODAS' },
    paridad !== 'TODAS' && {
      clave: 'paridad',
      texto: NOMBRE_PARIDAD[paridad],
      porDefecto: 'TODAS',
    },
    liquidez !== 'TODAS' && {
      clave: 'liquidez',
      texto: NOMBRE_LIQUIDEZ[liquidez],
      porDefecto: 'TODAS',
    },
    orden !== 'TIR' && { clave: 'orden', texto: NOMBRE_ORDEN[orden], porDefecto: 'TIR' },
  ].filter((a): a is { clave: string; texto: string; porDefecto: string } => Boolean(a));

  const gruposFiltro = (
    [
      hayMonitor && {
        clave: 'vista',
        etiqueta: 'Qué ONs ver',
        titulo: (
          <>
            Qué ONs ver <Termino id="monitor" />
          </>
        ),
        opciones: opciones(['TODAS', 'MONITOR'] as FiltroVista[], NOMBRE_VISTA),
        valor: vista,
        porDefecto: 'TODAS',
      },
      monedas.length > 1 && {
        clave: 'moneda',
        etiqueta: 'Moneda',
        titulo: 'Moneda',
        opciones: opciones(['TODAS', ...monedas] as FiltroMoneda[], NOMBRE_MONEDA),
        valor: moneda,
        porDefecto: 'TODAS',
      },
      pagos.length > 1 && {
        clave: 'pago',
        etiqueta: 'En qué dólar cobrás',
        titulo: (
          <>
            En qué dólar cobrás <Termino id="monedaPago" />
          </>
        ),
        opciones: opciones(['TODAS', ...pagos] as FiltroPago[], NOMBRE_PAGO),
        valor: pago,
        porDefecto: 'TODAS',
      },
      grupos.length > 1 && {
        clave: 'calificacion',
        etiqueta: 'Calificación',
        titulo: (
          <>
            Calificación <Termino id="calificacion" />
          </>
        ),
        opciones: opciones(['TODAS', ...grupos] as FiltroCalificacion[], NOMBRE_CALIFICACION),
        valor: calificacion,
        porDefecto: 'TODAS',
      },
      paridades.length > 1 && {
        clave: 'paridad',
        etiqueta: 'Paridad',
        titulo: (
          <>
            Paridad <Termino id="paridad" />
          </>
        ),
        opciones: opciones(['TODAS', ...paridades] as FiltroParidad[], NOMBRE_PARIDAD),
        valor: paridad,
        porDefecto: 'TODAS',
      },
      liquideces.length > 1 && {
        clave: 'liquidez',
        etiqueta: 'Liquidez en dólares',
        titulo: (
          <>
            Liquidez <Termino id="volumen" />
          </>
        ),
        opciones: opciones(['TODAS', ...liquideces] as FiltroLiquidez[], NOMBRE_LIQUIDEZ),
        valor: liquidez,
        porDefecto: 'TODAS',
      },
      leyes.length > 1 && {
        clave: 'ley',
        etiqueta: 'Ley',
        titulo: (
          <>
            Ley <Termino id="ley" />
          </>
        ),
        opciones: opciones(['TODAS', ...leyes] as FiltroLey[], NOMBRE_LEY),
        valor: ley,
        porDefecto: 'TODAS',
      },
      {
        clave: 'orden',
        etiqueta: 'Ordenar por',
        titulo: 'Ordenar por',
        opciones: opciones(
          ['TIR', 'VENCIMIENTO', 'PARIDAD', 'VOLUMEN', 'DURATION'] as Orden[],
          NOMBRE_ORDEN,
        ),
        valor: orden,
        porDefecto: 'TIR',
      },
    ] as (GrupoFiltro | false)[]
  ).filter((g): g is GrupoFiltro => g !== false);

  // La curva va en una sola moneda: en pesos si se filtró por pesos; si no, en dólares.
  const monedaCurva = moneda === 'ARS' ? 'ARS' : 'USD';
  const candidatos = visibles
    .filter((o) => (o.monedaEmision === 'ARS') === (monedaCurva === 'ARS'))
    .filter((o) => o.analisis.tir !== null);
  const puntos: PuntoCurva[] = candidatos
    .map((o) => ({
      ticker: o.ticker,
      emisor: o.emisor.nombre,
      tir: Number(o.analisis.tir),
      anios: aniosHasta(hoyAR, o.fechaVencimiento),
      clasificacion: o.emisor.clasificacion,
    }))
    .filter(
      (p) =>
        p.anios > 0 && p.tir >= TIR_MIN_CURVA && (monedaCurva === 'ARS' || p.tir <= TIR_MAX_CURVA),
    );
  const fueraDeCurva = candidatos.length - puntos.length;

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
      <BarraFija>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Buscar por empresa o ticker"
              placeholder="Buscar empresa o ticker"
              className="h-11 pl-9"
              value={busqueda}
              onChange={(e) => cambiar('q', e.target.value, '')}
              maxLength={60}
            />
          </div>
          <Button variant="outline" className="h-11 shrink-0" onClick={() => setVerFiltros(true)}>
            <ListFilter /> Filtrar
            {activos.length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground">
                {activos.length}
              </span>
            )}
          </Button>
        </div>

        {activos.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Filtros activos">
            {activos.map((a) => (
              <button
                key={a.clave}
                type="button"
                onClick={() => cambiar(a.clave, a.porDefecto, a.porDefecto)}
                className="flex h-8 items-center gap-1 rounded-full bg-primary/10 pl-3 pr-2 text-sm font-medium"
                aria-label={`Quitar filtro ${a.texto}`}
              >
                {a.texto}
                <X className="h-4 w-4" aria-hidden />
              </button>
            ))}
          </div>
        )}
      </BarraFija>

      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/mas/ons/calendario"
          className="flex min-h-12 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium transition hover:bg-accent"
        >
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          Cuándo pagan
        </Link>
        <button
          type="button"
          onClick={() => setVerCurva(true)}
          disabled={puntos.length < 2}
          className="flex min-h-12 items-center gap-2 rounded-xl border bg-card px-3 text-left text-sm font-medium transition hover:bg-accent disabled:opacity-50"
        >
          <ChartScatter className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          Ver en un gráfico
        </button>
      </div>

      {visibles.length === 0 ? (
        <Vacio
          icono={Landmark}
          titulo={busqueda ? 'No encontramos ONs con esa búsqueda' : 'No hay ONs con estos filtros'}
          accion={
            <Button
              variant="outline"
              onClick={() => setParams(new URLSearchParams(), { replace: true })}
            >
              Ver todas
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              {visibles.length === ons.length
                ? `${ons.length} ONs`
                : `${visibles.length} de ${ons.length} ONs`}
            </span>
            {ultima && (
              <span className="flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Precios actualizados </span>
                {cuandoCorto(describirCuando(ultima.en))}
              </span>
            )}
          </div>
          {visibles.map((o) => (
            <TarjetaON
              key={o.ticker}
              on={o}
              elegida={elegidas.includes(o.ticker)}
              puedeElegir={elegidas.length < MAX_COMPARAR}
              onAlternar={() => alternar(o.ticker)}
            />
          ))}
        </div>
      )}

      <AvisoNoRecomendacion />

      <FiltrosONs
        abierto={verFiltros}
        onCerrar={() => setVerFiltros(false)}
        grupos={gruposFiltro}
        cantidad={visibles.length}
        onCambiar={cambiar}
        onLimpiar={limpiar}
      />

      <Panel
        abierto={verCurva}
        onAbiertoChange={setVerCurva}
        titulo="Rendimiento según el plazo"
        descripcion={`Cada punto es una ON ${monedaCurva === 'USD' ? 'en dólares' : 'en pesos'}`}
      >
        <div className="space-y-3">
          {verCurva && (
            <Suspense fallback={<Esqueleto className="h-72 w-full rounded-xl" />}>
              <CurvaRendimientos puntos={puntos} onElegir={(t) => navigate(`/mas/ons/${t}`)} />
            </Suspense>
          )}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-success" aria-hidden /> Verde
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-warning" aria-hidden /> Amarillo
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-destructive" aria-hidden /> Rojo
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground" aria-hidden /> Sin
              clasificar
            </li>
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
            <Termino id="curva" className="min-h-10 font-medium text-primary">
              Cómo se lee
            </Termino>
            {fueraDeCurva > 0 && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {fueraDeCurva === 1
                  ? '1 ON fuera del gráfico'
                  : `${fueraDeCurva} fuera del gráfico`}
                <Ayuda titulo="ONs fuera del gráfico">
                  <p>
                    {fueraDeCurva === 1
                      ? 'Una ON no aparece porque'
                      : `${fueraDeCurva} ONs no aparecen porque`}{' '}
                    {monedaCurva === 'USD'
                      ? `su rendimiento da menos de ${TIR_MIN_CURVA}% o más de ${TIR_MAX_CURVA}%`
                      : 'su rendimiento da negativo'}
                    , algo poco común que suele venir de un precio viejo o de una situación especial
                    de la empresa.
                  </p>
                  <p>Siguen en la lista.</p>
                </Ayuda>
              </span>
            )}
          </div>
        </div>
      </Panel>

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
    <Pagina titulo="Obligaciones negociables" volverA="/mas" ayuda={ayudaDe('listado')}>
      <ConAnalizador>
        <Listado />
      </ConAnalizador>
    </Pagina>
  );
}
