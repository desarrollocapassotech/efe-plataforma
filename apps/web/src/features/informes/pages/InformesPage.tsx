import {
  CATEGORIAS_INFORME,
  CategoriaInformeSchema,
  ETIQUETAS_CATEGORIA_INFORME,
  type CategoriaInforme,
  type InformeResumido,
} from '@efe/shared/schemas';
import { Lock, Newspaper } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Aparecer, Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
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

function FiltroCategoria({
  valor,
  onChange,
}: {
  valor: CategoriaInforme | null;
  onChange: (c: CategoriaInforme | null) => void;
}) {
  const opciones: { valor: CategoriaInforme | null; etiqueta: string }[] = [
    { valor: null, etiqueta: 'Todos' },
    ...CATEGORIAS_INFORME.map((c) => ({ valor: c, etiqueta: ETIQUETAS_CATEGORIA_INFORME[c] })),
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Categoría"
      className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
    >
      {opciones.map((o) => (
        <button
          key={o.valor ?? 'todos'}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          onClick={() => onChange(o.valor)}
          className={cn(
            'flex h-10 shrink-0 items-center rounded-full border px-3 text-sm font-medium transition',
            o.valor === valor
              ? 'border-primary bg-primary/5 text-foreground'
              : 'text-muted-foreground hover:bg-accent',
          )}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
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
    <Pagina titulo="Informes" volverA="/mas">
      <p className="text-sm text-muted-foreground">
        Qué está pasando en la economía y los mercados, y cómo puede afectar tus decisiones.
      </p>
      <FiltroCategoria valor={categoria} onChange={setCategoria} />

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
