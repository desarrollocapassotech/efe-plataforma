import {
  CATEGORIAS_INFORME,
  CategoriaInformeSchema,
  ETIQUETAS_CATEGORIA_INFORME,
  type CategoriaInforme,
  type InformeResumido,
} from '@efe/shared/schemas';
import {
  Banknote,
  Building2,
  ChartCandlestick,
  ChartLine,
  Check,
  ChevronDown,
  DollarSign,
  Factory,
  Globe,
  Landmark,
  LayoutGrid,
  Lock,
  Newspaper,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { BarraFija, Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';
import { fechaInforme } from '../formato';
import { useInformes } from '../hooks';

/** La categoría va en la URL: al volver de un informe, el filtro sigue puesto. */
function useCategoria(): [CategoriaInforme | null, (c: CategoriaInforme | null) => void] {
  const [params, setParams] = useSearchParams();
  const leida = CategoriaInformeSchema.safeParse(params.get('categoria'));
  const elegir = (c: CategoriaInforme | null) =>
    setParams(c ? { categoria: c } : {}, { replace: true });
  return [leida.success ? leida.data : null, elegir];
}

// Un ícono por tema: ayuda a reconocerlos de un vistazo, sin tener que leer todo.
const ICONOS_CATEGORIA: Record<CategoriaInforme, LucideIcon> = {
  ECONOMIA_ARGENTINA: Landmark,
  ECONOMIA_INTERNACIONAL: Globe,
  MERCADO_DE_CAPITALES: ChartCandlestick,
  RENTA_FIJA: Banknote,
  RENTA_VARIABLE: ChartLine,
  DOLAR_E_INFLACION: DollarSign,
  POLITICA_MONETARIA: Building2,
  EMPRESAS_Y_SECTORES: Factory,
};

/**
 * Filtro por tema: un botón grande que dice qué se está viendo y abre una lista con todos los
 * temas, uno por renglón y con su ícono. Reemplaza a los chips con scroll horizontal, que
 * cortaban los nombres y no dejaban ver que había más opciones.
 */
function FiltroCategoria({
  valor,
  onChange,
}: {
  valor: CategoriaInforme | null;
  onChange: (c: CategoriaInforme | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const opciones: { valor: CategoriaInforme | null; etiqueta: string; icono: LucideIcon }[] = [
    { valor: null, etiqueta: 'Todos los temas', icono: LayoutGrid },
    ...CATEGORIAS_INFORME.map((c) => ({
      valor: c,
      etiqueta: ETIQUETAS_CATEGORIA_INFORME[c],
      icono: ICONOS_CATEGORIA[c],
    })),
  ];
  const actual = opciones.find((o) => o.valor === valor) ?? opciones[0]!;
  const IconoActual = actual.icono;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-haspopup="dialog"
        className="flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card px-4 py-2 text-left transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <IconoActual className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">Tema</span>
          <span className="block font-medium leading-snug">{actual.etiqueta}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          Cambiar
          <ChevronDown className="h-4 w-4" aria-hidden />
        </span>
      </button>

      <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo="Elegí un tema">
        <div role="radiogroup" aria-label="Tema" className="-mx-2 space-y-1">
          {opciones.map((o) => {
            const Icono = o.icono;
            const elegido = o.valor === valor;
            return (
              <button
                key={o.valor ?? 'todos'}
                type="button"
                role="radio"
                aria-checked={elegido}
                onClick={() => {
                  onChange(o.valor);
                  setAbierto(false);
                }}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-lg px-3 text-left text-base transition',
                  elegido ? 'bg-primary/5 font-semibold' : 'hover:bg-accent',
                )}
              >
                <Icono className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="flex-1">{o.etiqueta}</span>
                {elegido && <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
              </button>
            );
          })}
        </div>
      </Panel>
    </>
  );
}

function TarjetaInforme({ informe }: { informe: InformeResumido }) {
  return (
    <Link
      to={`/mas/informes/${informe.slug}`}
      className="block space-y-2 rounded-xl border bg-card p-4 transition hover:bg-accent"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow truncate">
          {ETIQUETAS_CATEGORIA_INFORME[informe.categoria]} · {fechaInforme(informe.publicadoEn)}
        </p>
        {informe.acceso === 'PREMIUM' && (
          <span className="flex shrink-0 items-center gap-1 rounded-md bg-gold/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-foreground">
            {informe.bloqueado && <Lock className="h-3 w-3" aria-hidden />}
            Premium
          </span>
        )}
      </div>
      <h2 className="font-semibold leading-snug">{informe.titulo}</h2>
      <p className="line-clamp-3 text-sm text-muted-foreground">{informe.resumen}</p>
    </Link>
  );
}

// Informes y análisis que escribe EFE desde el admin (Etapa 2, Insights).
export function InformesPage() {
  const [categoria, setCategoria] = useCategoria();
  const consulta = useInformes(categoria);
  const informes = consulta.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Pagina
      titulo="Informes"
      volverA="/mas"
      ayuda={{
        titulo: 'Informes de EFE',
        texto: (
          <p>
            Qué está pasando en la economía y los mercados, y cómo puede afectar tus decisiones.
            Filtrá por tema con los botones de arriba.
          </p>
        ),
      }}
    >
      {/* Sin informes todavía, no hay nada que filtrar: el filtro aparece cuando hay alguno. */}
      {(categoria !== null || informes.length > 0) && (
        <BarraFija>
          <FiltroCategoria valor={categoria} onChange={setCategoria} />
        </BarraFija>
      )}

      {consulta.isPending ? (
        <Cargando texto="Cargando informes…" forma="tarjetas" filas={3} />
      ) : consulta.isError ? (
        <ErrorCarga
          mensaje="No pudimos cargar los informes."
          onReintentar={() => void consulta.refetch()}
        />
      ) : informes.length === 0 ? (
        <Vacio
          icono={Newspaper}
          titulo={categoria ? 'No hay informes de esta categoría' : 'Todavía no hay informes'}
          texto={
            categoria
              ? 'Probá con otra o mirá todos.'
              : 'Cuando publiquemos el primero, lo vas a ver acá.'
          }
          accion={
            categoria ? (
              <Button variant="outline" onClick={() => setCategoria(null)}>
                Ver todos
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Aparecer>
          <div className="space-y-3">
            {informes.map((i) => (
              <TarjetaInforme key={i.slug} informe={i} />
            ))}
          </div>
          {consulta.hasNextPage && (
            <Button
              variant="outline"
              className="w-full"
              disabled={consulta.isFetchingNextPage}
              onClick={() => void consulta.fetchNextPage()}
            >
              {consulta.isFetchingNextPage ? 'Cargando…' : 'Ver más informes'}
            </Button>
          )}
        </Aparecer>
      )}
    </Pagina>
  );
}
