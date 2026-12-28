import { rangoDePeriodo } from '@efe/shared/fechas';
import type { ItemPrevisto, Movimiento } from '@efe/shared/schemas';
import { Clock, ListFilter, Loader2, Plus, Receipt, Repeat, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CurrencyAmount } from '@/components/CurrencyAmount';
import { Cargando, ErrorCarga, Vacio } from '@/components/Estados';
import { MesNavigator } from '@/components/MesNavigator';
import { BarraFija, Pagina } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { IconoCategoria } from '@/features/categorias/components/IconoCategoria';
import { useCategorias } from '@/features/categorias/hooks';
import { usePrevistos } from '@/features/dashboard/hooks';
import { diaYMes, nombreDia, nombrePeriodo } from '@/lib/fechas-ui';
import { cn } from '@/lib/utils';
import { agruparPorDia, type ItemLista } from '../agrupar';
import { useCargaRapida } from '../carga-rapida-context';
import { FiltrosPanel } from '../components/FiltrosPanel';
import { aParametros, cantidadFiltros, leerFiltros, type FiltrosLista } from '../filtros';
import { useMovimientos } from '../hooks';
import { montoLegible } from '@/lib/formato';

export function MovimientosPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filtros = leerFiltros(searchParams);
  const [verFiltros, setVerFiltros] = useState(false);
  const { abrir } = useCargaRapida();
  const categorias = useCategorias();

  const cambiar = (nuevos: FiltrosLista) => setSearchParams(aParametros(nuevos), { replace: true });
  const { desde, hasta } = rangoDePeriodo(filtros.mes);

  // Una sola cuenta (decisión de producto del 30/11/2026): la web no muestra transferencias.
  const movimientos = useMovimientos(
    { desde, hasta, tipo: filtros.tipo, categoriaId: filtros.categoriaId, q: filtros.q },
    true,
  );

  // Cuotas de tarjeta y fijos del mes: lo que todavía no llegó va aparte ("Por venir");
  // las cuotas ya vencidas se listan con los movimientos de su día.
  const previstos = usePrevistos(filtros.mes);
  const delMes = (previstos.data?.items ?? []).filter((p) => coincide(p, filtros));
  const porVenir = delMes.filter((p) => p.porVenir);

  const error = movimientos.error;
  const listaMov = movimientos.data?.pages.flatMap((p) => p.items) ?? [];
  const hayMas = movimientos.hasNextPage;
  const dias = agruparPorDia(
    listaMov,
    [],
    hayMas ? listaMov.at(-1)?.fecha : undefined,
    delMes.filter((p) => !p.porVenir),
  );

  // Scroll infinito: cuando el final de la lista entra en pantalla, se pide la página siguiente.
  const finalRef = useRef<HTMLDivElement>(null);
  const { fetchNextPage, isFetchingNextPage } = movimientos;
  useEffect(() => {
    const nodo = finalRef.current;
    if (!nodo || !hayMas) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: '400px' },
    );
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [hayMas, isFetchingNextPage, fetchNextPage]);

  const nFiltros = cantidadFiltros(filtros);
  const chips = chipsDeFiltros(filtros, categorias.data ?? []);

  return (
    <Pagina
      titulo="Movimientos"
      volverA="/"
      accion={
        <Button variant="outline" size="sm" onClick={() => setVerFiltros(true)}>
          <ListFilter /> Filtrar
          {nFiltros > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground">
              {nFiltros}
            </span>
          )}
        </Button>
      }
    >
      <BarraFija>
        <MesNavigator periodo={filtros.mes} onChange={(mes) => cambiar({ ...filtros, mes })} />

        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Filtros activos">
            {chips.map((chip) => (
              <button
                key={chip.clave}
                type="button"
                onClick={() => cambiar({ ...filtros, ...chip.quitar })}
                className="flex h-8 items-center gap-1 rounded-full bg-primary/10 pl-3 pr-2 text-sm font-medium"
                aria-label={`Quitar filtro ${chip.texto}`}
              >
                {chip.texto}
                <X className="h-4 w-4" />
              </button>
            ))}
          </div>
        )}
      </BarraFija>

      {movimientos.isPending ? (
        <Cargando filas={6} />
      ) : error ? (
        <ErrorCarga mensaje={error.message} onReintentar={() => void movimientos.refetch()} />
      ) : dias.length === 0 && porVenir.length === 0 ? (
        <Vacio
          icono={Receipt}
          titulo={
            nFiltros > 0
              ? 'No hay nada con estos filtros'
              : `No cargaste nada en ${nombrePeriodo(filtros.mes).toLowerCase()}`
          }
          accion={
            nFiltros > 0 ? (
              <Button variant="outline" onClick={() => cambiar({ mes: filtros.mes })}>
                Ver todo
              </Button>
            ) : (
              <Button onClick={() => abrir({ modo: 'nuevo', tipo: 'GASTO' })}>
                <Plus /> Cargar
              </Button>
            )
          }
        />
      ) : (
        <div className="efe-aparecer space-y-5">
          {porVenir.length > 0 && <PorVenir items={porVenir} periodo={filtros.mes} />}
          {dias.map((dia) => (
            <section key={dia.fecha} aria-label={nombreDia(dia.fecha)}>
              <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-sm font-semibold text-muted-foreground">
                  {nombreDia(dia.fecha)}
                </h2>
                <p className="text-right text-sm tabular-nums text-muted-foreground">
                  {dia.totales
                    .map((t) => montoLegible(t.neto, t.moneda, { signo: true }))
                    .join(' · ')}
                </p>
              </div>
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {dia.items.map((item) => (
                  <li
                    key={
                      item.clase === 'movimiento'
                        ? item.movimiento.id
                        : item.clase === 'previsto'
                          ? item.previsto.clave
                          : item.transferencia.id
                    }
                  >
                    <FilaItem
                      item={item}
                      onClick={() =>
                        item.clase === 'movimiento' &&
                        abrir({ modo: 'editar', movimiento: item.movimiento })
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div ref={finalRef} />
          {hayMas && (
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => void fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage && <Loader2 className="animate-spin" />}
              {isFetchingNextPage ? 'Cargando…' : 'Ver más'}
            </Button>
          )}
        </div>
      )}

      <FiltrosPanel
        abierto={verFiltros}
        onCerrar={() => setVerFiltros(false)}
        filtros={filtros}
        categorias={(categorias.data ?? []).filter(
          (c) => !c.archivada || c.id === filtros.categoriaId,
        )}
        onAplicar={cambiar}
      />
    </Pagina>
  );
}

function chipsDeFiltros(
  f: FiltrosLista,
  categorias: { id: string; nombre: string; icono: string }[],
) {
  const chips: { clave: string; texto: string; quitar: Partial<FiltrosLista> }[] = [];
  const tipos = { GASTO: 'Egresos', INGRESO: 'Ingresos' };
  if (f.tipo) chips.push({ clave: 'tipo', texto: tipos[f.tipo], quitar: { tipo: undefined } });
  if (f.categoriaId) {
    const c = categorias.find((x) => x.id === f.categoriaId);
    chips.push({
      clave: 'categoria',
      texto: c ? `${c.icono} ${c.nombre}` : 'Categoría',
      quitar: { categoriaId: undefined },
    });
  }
  if (f.q) chips.push({ clave: 'q', texto: `"${f.q}"`, quitar: { q: undefined } });
  return chips;
}

/** ¿El previsto entra con los filtros de la lista? (la API no los filtra). */
function coincide(p: ItemPrevisto, f: FiltrosLista): boolean {
  if (f.tipo && p.tipo !== f.tipo) return false;
  if (f.categoriaId && p.categoria?.id !== f.categoriaId) return false;
  if (f.q && !p.descripcion.toLowerCase().includes(f.q.toLowerCase())) return false;
  return true;
}

/** Lo que todavía no llegó este mes, aparte y en amarillo suave, del más cercano al más lejano. */
function PorVenir({ items, periodo }: { items: ItemPrevisto[]; periodo: string }) {
  return (
    <section aria-label="Por venir">
      <h2 className="mb-2 flex items-center gap-1.5 px-1 text-sm font-semibold text-muted-foreground">
        <Clock className="h-4 w-4" aria-hidden /> Por venir
      </h2>
      <ul className="divide-y divide-gold-light/60 overflow-hidden rounded-lg border border-gold-light/80 bg-gold-light/15">
        {items.map((p) => (
          <li key={p.clave}>
            <FilaPrevisto p={p} periodo={periodo} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function FilaPrevisto({ p, periodo }: { p: ItemPrevisto; periodo: string }) {
  const navigate = useNavigate();
  const dia = diaYMes(Number(p.fecha.slice(8)), Number(p.fecha.slice(5, 7)));
  const detalle = p.cuota
    ? p.cuota.cantidadCuotas > 1
      ? `Cuota ${p.cuota.numero} de ${p.cuota.cantidadCuotas}`
      : p.cuota.tarjeta.nombre
    : 'Fijo';
  return (
    <button
      type="button"
      onClick={() =>
        void navigate(
          p.cuota ? `/tarjetas/${p.cuota.tarjeta.id}?periodo=${periodo}` : '/mas/recurrentes',
        )
      }
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-gold-light/25"
    >
      <IconoPrevisto p={p} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{p.descripcion}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {dia} · {detalle}
        </span>
      </span>
      <CurrencyAmount
        valor={p.tipo === 'GASTO' ? `-${p.monto}` : p.monto}
        moneda={p.moneda}
        className={cn('font-semibold', p.tipo === 'INGRESO' && 'text-success')}
      />
    </button>
  );
}

function IconoPrevisto({ p }: { p: ItemPrevisto }) {
  return p.categoria ? (
    <IconoCategoria icono={p.categoria.icono} color={p.categoria.color} tamano="sm" />
  ) : (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-lg"
      aria-hidden
    >
      {p.cuota ? '💳' : p.tipo === 'GASTO' ? '🧾' : '💰'}
    </span>
  );
}

function FilaItem({ item, onClick }: { item: ItemLista; onClick: () => void }) {
  const navigate = useNavigate();
  if (item.clase === 'previsto') {
    // Cuota ya vencida: va al resumen de su tarjeta.
    const p = item.previsto;
    return (
      <button
        type="button"
        onClick={() =>
          p.cuota && void navigate(`/tarjetas/${p.cuota.tarjeta.id}?periodo=${p.fecha.slice(0, 7)}`)
        }
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-accent"
      >
        <IconoPrevisto p={p} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{p.descripcion}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {p.cuota && p.cuota.cantidadCuotas > 1
              ? `Cuota ${p.cuota.numero} de ${p.cuota.cantidadCuotas}`
              : (p.cuota?.tarjeta.nombre ?? 'Fijo')}
          </span>
        </span>
        <CurrencyAmount valor={`-${p.monto}`} moneda={p.moneda} className="font-semibold" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-accent"
    >
      {item.clase === 'movimiento' && <ContenidoMovimiento m={item.movimiento} />}
    </button>
  );
}

function ContenidoMovimiento({ m }: { m: Movimiento }) {
  const titulo = m.descripcion || m.categoria?.nombre || 'Sin categoría';
  const detalle = m.descripcion ? (m.categoria?.nombre ?? '') : '';
  const provisorio = m.id.startsWith('provisorio-');
  return (
    <>
      {m.categoria ? (
        <IconoCategoria icono={m.categoria.icono} color={m.categoria.color} tamano="sm" />
      ) : (
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-lg"
          aria-hidden
        >
          {m.tipo === 'GASTO' ? '🧾' : '💰'}
        </span>
      )}
      <span className={cn('min-w-0 flex-1', provisorio && 'opacity-60')}>
        <span className="block truncate font-medium">{titulo}</span>
        <span className="flex items-center gap-1 truncate text-sm text-muted-foreground">
          {m.recurrenciaId && <Repeat className="h-3.5 w-3.5 shrink-0" aria-label="Se repite" />}
          {detalle}
        </span>
      </span>
      <CurrencyAmount
        valor={m.tipo === 'GASTO' ? `-${m.monto}` : m.monto}
        moneda={m.moneda}
        className={cn('font-semibold', m.tipo === 'INGRESO' && 'text-success')}
      />
    </>
  );
}
