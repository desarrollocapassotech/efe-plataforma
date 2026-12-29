import {
  describirCuando,
  ETIQUETAS_GRUPO_CALIFICACION,
  ETIQUETAS_NIVEL_LIQUIDEZ,
  ETIQUETAS_NIVEL_PARIDAD,
  GRUPOS_CALIFICACION,
  GRUPOS_LAMINA_MINIMA,
  ETIQUETAS_GRUPO_LAMINA_MINIMA,
  type GrupoLaminaMinima,
  grupoCalificacion,
  grupoLaminaMinima,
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
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { BarraFija, Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fechaCorta } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { AvisoNoRecomendacion } from '../components/Avisos';
import { ConAnalizador } from '../components/ConAnalizador';
import { FiltrosONs, type GrupoFiltro } from '../components/FiltrosONs';
import { LeyYPago, LiquidezEtiquetas, montoEn, ParidadEtiqueta } from '../components/IndicadoresON';
import { ayudaDe, Termino } from '../components/Termino';
import { cuandoCorto, MAX_COMPARAR, ordenarONs, type OrdenONs, porcentaje } from '../formato';
import { useONs, usePreciosActualizados } from '../hooks';

type FiltroMoneda = 'TODAS' | MonedaEmisionON;
type FiltroVista = 'TODAS' | 'MONITOR';
type FiltroPago = 'TODAS' | MonedaPagoON;
type FiltroCalificacion = 'TODAS' | GrupoCalificacion;
type FiltroLey = 'TODAS' | LeyON;
type FiltroLamina = 'TODAS' | GrupoLaminaMinima;
type FiltroParidad = 'TODAS' | NivelParidad;
type FiltroLiquidez = 'TODAS' | NivelLiquidez;
type Orden = OrdenONs;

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
const NOMBRE_LAMINA: Record<FiltroLamina, string> = {
  TODAS: 'Cualquiera',
  ...ETIQUETAS_GRUPO_LAMINA_MINIMA,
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

/** Varias opciones separadas por coma en la URL ("AAA,AA"); vacío = sin filtro. */
function leerVarias<T extends string>(valor: string | null, opciones: readonly T[]): T[] {
  if (!valor) return [];
  return valor.split(',').filter((v): v is T => (opciones as readonly string[]).includes(v));
}

/** Si pasa el filtro: sin nada elegido pasa todo. */
const pasa = <T extends string>(elegidas: readonly T[], valor: T | null | undefined) =>
  elegidas.length === 0 || (valor != null && elegidas.includes(valor));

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

/** Nombres de las opciones elegidas, para el chip: "AAA o AA". */
const nombres = <T extends string>(valores: readonly T[], nombre: Record<T, string>) =>
  valores.map((v) => nombre[v]).join(' o ');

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
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1.5">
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
  const laminas = GRUPOS_LAMINA_MINIMA.filter((g) =>
    ons.some((o) => grupoLaminaMinima(o.laminaMinima) === g),
  );
  // Solo ley argentina o de Nueva York (Elías, 29/12/2026).
  const leyes = LEYES_ON.filter((l) => l !== 'OTRA' && ons.some((o) => o.ley === l));
  const paridades = NIVELES_PARIDAD.filter((n) =>
    ons.some((o) => nivelParidad(o.analisis.paridad) === n),
  );
  const liquideces = NIVELES_LIQUIDEZ.filter((n) => ons.some((o) => liquidezDe(o) === n));

  const moneda = monedas.length > 1 ? leerVarias(params.get('moneda'), monedas) : [];
  const vista: FiltroVista = hayMonitor ? leer(params.get('vista'), ['MONITOR'] as const) : 'TODAS';
  const pago = pagos.length > 1 ? leerVarias(params.get('pago'), pagos) : [];
  const calificacion = grupos.length > 1 ? leerVarias(params.get('calificacion'), grupos) : [];
  const lamina = laminas.length > 1 ? leerVarias(params.get('lamina'), laminas) : [];
  const ley = leyes.length > 1 ? leerVarias(params.get('ley'), leyes) : [];
  const paridad = paridades.length > 1 ? leerVarias(params.get('paridad'), paridades) : [];
  const liquidez = liquideces.length > 1 ? leerVarias(params.get('liquidez'), liquideces) : [];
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
        pasa(moneda, o.monedaEmision) &&
        (vista === 'TODAS' || o.enMonitor) &&
        pasa(pago, o.monedaPago) &&
        pasa(calificacion, grupoCalificacion(o.calificacion)) &&
        pasa(ley, o.ley) &&
        pasa(lamina, grupoLaminaMinima(o.laminaMinima)) &&
        pasa(paridad, nivelParidad(o.analisis.paridad)) &&
        pasa(liquidez, liquidezDe(o)),
    ),
    orden,
  );

  // Filtros activos, para mostrarlos como chips que se sacan con un toque.
  const activos = [
    vista !== 'TODAS' && { clave: 'vista', texto: NOMBRE_VISTA[vista], porDefecto: 'TODAS' },
    moneda.length > 0 && {
      clave: 'moneda',
      texto: nombres(moneda, NOMBRE_MONEDA),
      porDefecto: '',
    },
    pago.length > 0 && {
      clave: 'pago',
      texto: `Cobrás en ${nombres(pago, NOMBRE_PAGO).toLowerCase()}`,
      porDefecto: '',
    },
    calificacion.length > 0 && {
      clave: 'calificacion',
      texto: `Calificación ${nombres(calificacion, NOMBRE_CALIFICACION)}`,
      porDefecto: '',
    },
    lamina.length > 0 && {
      clave: 'lamina',
      texto: `Lámina mínima ${nombres(lamina, NOMBRE_LAMINA).toLowerCase()}`,
      porDefecto: '',
    },
    ley.length > 0 && { clave: 'ley', texto: `Ley ${nombres(ley, NOMBRE_LEY)}`, porDefecto: '' },
    paridad.length > 0 && {
      clave: 'paridad',
      texto: nombres(paridad, NOMBRE_PARIDAD),
      porDefecto: '',
    },
    liquidez.length > 0 && {
      clave: 'liquidez',
      texto: nombres(liquidez, NOMBRE_LIQUIDEZ),
      porDefecto: '',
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
        valor: 'TODAS',
        valores: moneda,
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
        valor: 'TODAS',
        valores: pago,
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
        valor: 'TODAS',
        valores: calificacion,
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
        valor: 'TODAS',
        valores: paridad,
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
        valor: 'TODAS',
        valores: liquidez,
        porDefecto: 'TODAS',
      },
      laminas.length > 1 && {
        clave: 'lamina',
        etiqueta: 'Lámina mínima',
        titulo: (
          <>
            Lámina mínima <Termino id="laminaMinima" />
          </>
        ),
        opciones: opciones(['TODAS', ...laminas] as FiltroLamina[], NOMBRE_LAMINA),
        valor: 'TODAS',
        valores: lamina,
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
        valor: 'TODAS',
        valores: ley,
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
        <Link
          to="/mas/ons/curva"
          className="flex min-h-12 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium transition hover:bg-accent"
        >
          <ChartScatter className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          Curva de rendimientos
        </Link>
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
