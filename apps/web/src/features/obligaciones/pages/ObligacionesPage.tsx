import { hoy } from '@efe/shared/fechas';
import {
  describirCuando,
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
import {
  CalendarDays,
  ChartScatter,
  Check,
  ChevronRight,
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
import { Aparecer, Cargando, ErrorCarga, Esqueleto, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/ui/panel';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion, Consejo } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import type { PuntoCurva } from '../components/CurvaRendimientos';
import { FiltrosONs, type GrupoFiltro } from '../components/FiltrosONs';
import { Semaforo } from '../components/Semaforo';
import { Termino } from '../components/Termino';
import {
  aniosHasta,
  conSimbolo,
  MAX_COMPARAR,
  mesesTexto,
  ordenarONs,
  type OrdenONs,
  plazoTexto,
  porcentaje,
} from '../formato';
import { useONs, usePreciosActualizados } from '../hooks';

const CurvaRendimientos = lazy(() => import('../components/CurvaRendimientos'));

type FiltroMoneda = 'TODAS' | MonedaEmisionON;
type FiltroVista = 'TODAS' | 'MONITOR';
type FiltroPago = 'TODAS' | MonedaPagoON;
type FiltroCalificacion = 'TODAS' | GrupoCalificacion;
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
  TIR: 'Mayor rendimiento',
  VENCIMIENTO: 'Vencen antes',
  DURATION: 'Duration más corta',
};
const ORDEN_TEXTO: Record<Orden, string> = {
  TIR: 'de mayor a menor rendimiento',
  VENCIMIENTO: 'de la que vence antes a la que vence después',
  DURATION: 'de menor a mayor duration',
};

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
  const detalles = [
    plazoTexto(hoyAR, on.fechaVencimiento),
    on.mesesPago.length > 0 ? `Paga en ${mesesTexto(on.mesesPago)}` : null,
  ].filter(Boolean);
  return (
    <div className={cn('overflow-hidden rounded-xl border bg-card', elegida && 'border-primary')}>
      <Link
        to={`/mas/ons/${on.ticker}`}
        className="flex items-start justify-between gap-3 p-4 pb-3 transition hover:bg-accent"
      >
        <div className="min-w-0 space-y-1">
          <p className="truncate font-semibold leading-snug">{on.emisor.nombre}</p>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {on.ticker}
            {on.enMonitor && (
              <>
                <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden />
                <span className="sr-only">, en el monitor de EFE</span>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm">
            <Semaforo clasificacion={on.emisor.clasificacion} />
            {detalles.map((d) => (
              <span key={d} className="text-muted-foreground">
                {d}
              </span>
            ))}
          </div>
        </div>
        <div className="shrink-0 text-right">
          {analisis.tir !== null ? (
            <>
              <p className="text-xl font-semibold tabular-nums leading-tight">
                {porcentaje(analisis.tir)}
              </p>
              <p className="text-xs text-muted-foreground">por año</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Sin precio</p>
          )}
        </div>
      </Link>
      <div className="flex min-h-11 items-center justify-between gap-3 border-t pl-4 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">
          {precio
            ? `Precio ${conSimbolo(precio.precio, on.monedaEmision)} del ${fechaCorta(precio.fecha)}`
            : 'Todavía sin precio cargado'}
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

  const moneda: FiltroMoneda = monedas.length > 1 ? leer(params.get('moneda'), monedas) : 'TODAS';
  const vista: FiltroVista = hayMonitor ? leer(params.get('vista'), ['MONITOR'] as const) : 'TODAS';
  const pago: FiltroPago = pagos.length > 1 ? leer(params.get('pago'), pagos) : 'TODAS';
  const calificacion: FiltroCalificacion =
    grupos.length > 1 ? leer(params.get('calificacion'), grupos) : 'TODAS';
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
        (calificacion === 'TODAS' || grupoCalificacion(o.calificacion) === calificacion),
    ),
    orden,
  );

  // Filtros activos, para mostrarlos como chips que se sacan con un toque.
  const activos = [
    vista !== 'TODAS' && { clave: 'vista', texto: NOMBRE_VISTA[vista] },
    moneda !== 'TODAS' && { clave: 'moneda', texto: NOMBRE_MONEDA[moneda] },
    pago !== 'TODAS' && { clave: 'pago', texto: `Cobrás en ${NOMBRE_PAGO[pago].toLowerCase()}` },
    calificacion !== 'TODAS' && {
      clave: 'calificacion',
      texto: `Calificación ${NOMBRE_CALIFICACION[calificacion]}`,
    },
  ].filter((a): a is { clave: string; texto: string } => Boolean(a));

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
      {
        clave: 'orden',
        etiqueta: 'Ordenar por',
        titulo: 'Ordenar por',
        opciones: opciones(['TIR', 'VENCIMIENTO', 'DURATION'] as Orden[], NOMBRE_ORDEN),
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
              onClick={() => cambiar(a.clave, 'TODAS', 'TODAS')}
              className="flex h-8 items-center gap-1 rounded-full bg-primary/10 pl-3 pr-2 text-sm font-medium"
              aria-label={`Quitar filtro ${a.texto}`}
            >
              {a.texto}
              <X className="h-4 w-4" aria-hidden />
            </button>
          ))}
        </div>
      )}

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

      {vista === 'MONITOR' && (
        <p className="text-sm text-muted-foreground">
          Las ONs que sigue el equipo de EFE. No es una recomendación de inversión.
        </p>
      )}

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
          <p className="text-xs text-muted-foreground">
            {visibles.length === ons.length
              ? `${ons.length} ONs`
              : `${visibles.length} de ${ons.length} ONs`}
            , {ORDEN_TEXTO[orden]}
            {ultima && <> · Precios actualizados {describirCuando(ultima.en)}</>}
          </p>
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
        descripcion={`Cada punto es una ON ${monedaCurva === 'USD' ? 'en dólares' : 'en pesos'}, con el color del semáforo de su empresa.`}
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
          {fueraDeCurva > 0 && (
            <p className="text-xs text-muted-foreground">
              {fueraDeCurva === 1
                ? 'Una ON no aparece porque'
                : `${fueraDeCurva} ONs no aparecen porque`}{' '}
              {monedaCurva === 'USD'
                ? `su rendimiento da menos de ${TIR_MIN_CURVA}% o más de ${TIR_MAX_CURVA}%`
                : 'su rendimiento da negativo'}
              , algo poco común que suele venir de un precio viejo o de una situación especial de la
              empresa. Siguen en la lista.
            </p>
          )}
          <Consejo>
            <p>
              Una ON muy arriba de las demás con un plazo parecido suele tener más riesgo, no
              necesariamente ser una oportunidad. <Termino id="curva">Cómo se lee</Termino>
            </p>
          </Consejo>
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
    <Pagina titulo="Obligaciones negociables" volverA="/mas">
      <p className="text-sm text-muted-foreground">
        Le prestás plata a una empresa y te paga intereses. El % de cada una es cuánto rendiría por
        año si la comprás hoy y la tenés hasta que vence. Más rendimiento suele traer más riesgo.{' '}
        <Termino id="on">¿Qué es una ON?</Termino>
      </p>
      <ConAnalizador>
        <Listado />
      </ConAnalizador>
    </Pagina>
  );
}
