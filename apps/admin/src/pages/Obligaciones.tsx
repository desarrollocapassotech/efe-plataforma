import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  ClipboardPaste,
  DollarSign,
  Edit,
  EyeOff,
  Landmark,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ONAdmin } from '@efe/shared/schemas';
import { compararFechas, hoy } from '@efe/shared/fechas';
import { analizarON, fechaLiquidacion } from '@efe/shared/renta-fija';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_CAMPO, AYUDA_PANTALLA } from '@/lib/ayudas';
import { PantallaVacia } from '@/components/PantallaVacia';
import { SortableHead, type SortDirection } from '@/components/SortableHead';
import { ClasificacionMarca } from '@/components/obligaciones/ClasificacionMarca';
import { PegarPreciosDialog, PrecioONDialog } from '@/components/obligaciones/PreciosDialogs';
import { PreciosAutomaticosCard } from '@/components/obligaciones/PreciosAutomaticosCard';
import { LeyYPago, ParidadCelda, VolumenCelda } from '@/components/obligaciones/IndicadoresON';
import {
  Dato,
  EstadoListado,
  FiltrosAplicados,
  Seccion,
  fechaCorta,
  type FiltroAplicado,
} from '@/components/plataforma/comunes';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  CLAVE_ONS,
  ETIQUETAS_FRECUENCIA_ON,
  ETIQUETAS_LEY_ON,
  ETIQUETAS_MONEDA_EMISION_ON,
  ETIQUETAS_MONEDA_PAGO_ON,
  guardarDesdeON,
  numero,
  onsApi,
  simboloMoneda,
} from '@/lib/obligaciones';
import { Ayuda } from '@/components/Ayuda';
import { useAplicarSolo } from '@/hooks/useAplicarSolo';

type Estado =
  'todas' | 'publicadas' | 'borradores' | 'vencidas' | 'sinPrecio' | 'monitor' | 'revisar';
const NOMBRE_ESTADO: Record<Estado, string> = {
  todas: 'Todas',
  publicadas: 'Publicadas',
  borradores: 'Borradores',
  vencidas: 'Vencidas',
  sinPrecio: 'Sin precio de hoy',
  monitor: 'En el monitor',
  revisar: 'Para revisar',
};
type Filtros = { texto: string; estado: Estado };
const SIN_FILTROS: Filtros = { texto: '', estado: 'todas' };

type SortKey = 'ticker' | 'vencimiento' | 'tir' | 'paridad' | 'volumen';
const collator = new Intl.Collator('es', { sensitivity: 'base' });

const vencida = (on: ONAdmin, fecha: string) => compararFechas(on.fechaVencimiento, fecha) <= 0;

export const EstadoONBadge = ({ on }: { on: ONAdmin }) => (
  <Badge
    variant="outline"
    className={
      on.publicada
        ? 'w-24 justify-center border-success/30 bg-success/10 text-foreground'
        : 'w-24 justify-center border-border bg-muted text-muted-foreground'
    }
  >
    {on.publicada ? 'Publicada' : 'Borrador'}
  </Badge>
);

/** Qué quiere decir cada marca, en palabras simples (se ve al pasar el mouse o tocarla). */
export const AYUDA_MARCAS_ON = {
  monitor:
    'Está en el monitor de EFE: la selección de ONs que siguen los clientes Premium, con su propio calendario de cobros.',
  revisar:
    'Algún dato no salió directo de una fuente (por ejemplo, el cronograma de pagos) y hay que confirmarlo con el prospecto. Abrí la ON para ver qué falta. Los clientes no ven esta marca.',
} as const;

/** Marca con su explicación: aparece al pasar el mouse y, en el celular, al tocarla. */
const Marca = ({
  texto,
  ayuda,
  className,
}: {
  texto: string;
  ayuda: string;
  className: string;
}) => (
  <button
    type="button"
    aria-label={`${texto}: ${ayuda}`}
    data-tooltip={ayuda}
    data-tooltip-toque=""
    className="cursor-help rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    onClick={(e) => e.stopPropagation()}
  >
    <Badge variant="outline" className={`px-1.5 text-[10px] ${className}`}>
      {texto}
    </Badge>
  </button>
);

/** Marcas chicas junto al ticker: si está en el monitor y si falta revisar algún dato. */
export const MarcasON = ({ on }: { on: ONAdmin }) =>
  on.enMonitor || on.revisar ? (
    <span className="ml-2 inline-flex gap-1 align-middle">
      {on.enMonitor && (
        <Marca
          texto="Monitor"
          ayuda={AYUDA_MARCAS_ON.monitor}
          className="border-primary/30 bg-primary/10"
        />
      )}
      {on.revisar && (
        <Marca
          texto="Revisar"
          ayuda={AYUDA_MARCAS_ON.revisar}
          className="border-warning/40 bg-warning/10"
        />
      )}
    </span>
  ) : null;

const PrecioCelda = ({ on, fecha }: { on: ONAdmin; fecha: string }) =>
  on.precio ? (
    <span className="tabular-nums">
      {simboloMoneda(on.monedaEmision)} {numero(on.precio.precio)}
      <span
        className={`ml-2 text-xs ${on.precio.fecha === fecha ? 'text-muted-foreground' : 'text-warning'}`}
      >
        {fechaCorta(on.precio.fecha)}
      </span>
    </span>
  ) : (
    <span className="text-muted-foreground">Sin precio</span>
  );

type AnalisisFila = ReturnType<typeof analizarON> | null;

/** Lo que ve la web con el último precio (null si no hay precio o ya venció). */
const analisisDe = (on: ONAdmin, fecha: string): AnalisisFila => {
  if (!on.precio || vencida(on, fecha)) return null;
  try {
    return analizarON({
      flujos: on.flujos,
      fechaEmision: on.fechaEmision,
      frecuencia: on.frecuencia,
      fecha: fechaLiquidacion(fecha),
      precio: on.precio.precio,
    });
  } catch {
    return null;
  }
};

/** TIR para la celda: el número que más importa, a la vista. */
const TirCelda = ({ analisis }: { analisis: AnalisisFila }) =>
  analisis?.tir ? (
    <span className="text-base font-semibold tabular-nums text-primary">
      {numero(analisis.tir)} %
    </span>
  ) : (
    <span className="text-muted-foreground">—</span>
  );

/** Panel con la ficha de la ON y lo que se ve en la web con el último precio. */
const ONSheet = ({
  on,
  onOpenChange,
}: {
  on: ONAdmin | null;
  onOpenChange: (open: boolean) => void;
}) => {
  const fecha = hoy();
  const analisis = on ? analisisDe(on, fecha) : null;
  return (
    <Sheet open={Boolean(on)} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl">
        {on && (
          <>
            <SheetHeader>
              <EstadoONBadge on={on} />
              <SheetTitle>
                {on.ticker} · {on.nombre}
              </SheetTitle>
              <SheetDescription>
                <ClasificacionMarca clasificacion={on.emisor.clasificacion} /> · {on.emisor.nombre}
              </SheetDescription>
            </SheetHeader>
            <SheetBody className="space-y-5 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
              <Seccion titulo="Ficha">
                <Dato label="Moneda">{ETIQUETAS_MONEDA_EMISION_ON[on.monedaEmision]}</Dato>
                <Dato label="Ley">{ETIQUETAS_LEY_ON[on.ley]}</Dato>
                <Dato label="Se cobra en">
                  {on.monedaPago ? ETIQUETAS_MONEDA_PAGO_ON[on.monedaPago] : '—'}
                </Dato>
                <Dato label="Emisión">{on.fechaEmision ? fechaCorta(on.fechaEmision) : '—'}</Dato>
                <Dato label="Vencimiento">{fechaCorta(on.fechaVencimiento)}</Dato>
                <Dato label="Tasa">
                  {numero(on.tasaAnual)} % anual
                  {on.descripcionTasa ? ` · ${on.descripcionTasa}` : ''}
                </Dato>
                <Dato label="Pagos">{ETIQUETAS_FRECUENCIA_ON[on.frecuencia]}</Dato>
                <Dato label="Amortización">{on.amortizacion}</Dato>
                <Dato label="Calificación">
                  {on.calificacion
                    ? `${on.calificacion}${on.calificadora ? ` (${on.calificadora})` : ''}`
                    : '—'}
                </Dato>
                <Dato label="Lámina mínima">
                  {on.laminaMinima ? numero(on.laminaMinima, 0) : '—'}
                </Dato>
                <Dato label="Monitor de EFE">{on.enMonitor ? 'Sí' : 'No'}</Dato>
              </Seccion>
              {on.revisar && (
                <Seccion titulo="Para revisar">
                  <p className="whitespace-pre-line text-sm">
                    {on.motivoRevision ?? 'Falta confirmar algún dato contra el prospecto.'}
                  </p>
                </Seccion>
              )}
              {on.origenDatos && (
                <Seccion titulo="De dónde salen los datos">
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {on.origenDatos}
                  </p>
                </Seccion>
              )}
              <Seccion titulo="Con el último precio">
                <Dato label="Precio">
                  <PrecioCelda on={on} fecha={fecha} />
                </Dato>
                {analisis ? (
                  <>
                    <Dato label="TIR">{analisis.tir ? `${numero(analisis.tir)} %` : '—'}</Dato>
                    <Dato label="Paridad">
                      <ParidadCelda paridad={analisis.paridad} />
                    </Dato>
                    <Dato label="Volumen operado">
                      <VolumenCelda on={on} />
                    </Dato>
                    <Dato label="Duration modificada">
                      {analisis.durationModificada ? numero(analisis.durationModificada) : '—'}
                    </Dato>
                    <Dato label="Próximo pago">
                      {analisis.proximoPago
                        ? `${fechaCorta(analisis.proximoPago.fecha)}: ${numero(analisis.proximoPago.interes, 4)} de interés y ${numero(analisis.proximoPago.amortizacion, 4)} de capital`
                        : '—'}
                    </Dato>
                  </>
                ) : (
                  <Dato label="TIR">
                    {vencida(on, fecha) ? 'Vencida' : 'Cargá un precio para calcularla'}
                  </Dato>
                )}
              </Seccion>
              <section className="space-y-3 border-t border-border pt-5">
                <h3 className="eyebrow">Cronograma ({on.flujos.length} pagos)</h3>
                <ul className="space-y-1 text-sm tabular-nums">
                  {on.flujos.slice(0, 12).map((f) => (
                    <li key={f.fecha} className="grid grid-cols-3 gap-2">
                      <span>{fechaCorta(f.fecha)}</span>
                      <span className="text-right">{numero(f.interes, 4)}</span>
                      <span className="text-right">{numero(f.amortizacion, 4)}</span>
                    </li>
                  ))}
                  {on.flujos.length > 12 && (
                    <li className="text-xs text-muted-foreground">
                      Y {on.flujos.length - 12} pagos más.
                    </li>
                  )}
                </ul>
              </section>
              {on.notas && (
                <section className="space-y-3 border-t border-border pt-5">
                  <h3 className="eyebrow">Notas</h3>
                  <p className="whitespace-pre-wrap text-sm">{on.notas}</p>
                </section>
              )}
            </SheetBody>
            <SheetFooter>
              <Button asChild>
                <Link to={`/bonds/${on.id}/edit`}>
                  <Edit className="h-4 w-4" />
                  Editar
                </Link>
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

/** Obligaciones negociables que se analizan en la web (Etapa 3). */
export const Obligaciones = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const ons = useQuery({ queryKey: CLAVE_ONS, queryFn: onsApi.listar });
  const fechaHoy = hoy();

  const [borrador, setBorrador] = useState<Filtros>(SIN_FILTROS);
  const [aplicado, setAplicado] = useState<Filtros>(SIN_FILTROS);
  // Los filtros se aplican solos (sin botón Buscar).
  useAplicarSolo(borrador, aplicado, setAplicado, ['texto']);
  const [sortKey, setSortKey] = useState<SortKey>('tir');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [viendo, setViendo] = useState<ONAdmin | null>(null);
  const [cargandoPrecio, setCargandoPrecio] = useState<ONAdmin | null>(null);
  const [pegando, setPegando] = useState(false);
  const [confirmar, setConfirmar] = useState<{
    tipo: 'publicar' | 'ocultar' | 'eliminar';
    on: ONAdmin;
  } | null>(null);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const todas = useMemo(() => ons.data ?? [], [ons.data]);
  const analisisPorId = useMemo(
    () => new Map(todas.map((o) => [o.id, analisisDe(o, fechaHoy)])),
    [todas, fechaHoy],
  );
  const vigentes = useMemo(() => todas.filter((o) => !vencida(o, fechaHoy)), [todas, fechaHoy]);
  const lista = useMemo(() => {
    const f = sortDirection === 'asc' ? 1 : -1;
    const texto = aplicado.texto.trim().toLowerCase();
    return todas
      .filter(
        (o) => !texto || `${o.ticker} ${o.nombre} ${o.emisor.nombre}`.toLowerCase().includes(texto),
      )
      .filter((o) => {
        switch (aplicado.estado) {
          case 'publicadas':
            return o.publicada;
          case 'borradores':
            return !o.publicada;
          case 'vencidas':
            return vencida(o, fechaHoy);
          case 'sinPrecio':
            return !vencida(o, fechaHoy) && o.precio?.fecha !== fechaHoy;
          case 'monitor':
            return o.enMonitor;
          case 'revisar':
            return o.revisar;
          default:
            return true;
        }
      })
      .sort((a, b) => {
        // Solo para ordenar (no es un cálculo de dinero). Sin dato va siempre al final.
        const valor = (o: ONAdmin): number | null => {
          const an = analisisPorId.get(o.id);
          const v =
            sortKey === 'tir'
              ? an?.tir
              : sortKey === 'paridad'
                ? an?.paridad
                : sortKey === 'volumen'
                  ? o.precio?.montoOperado
                  : null;
          return v === null || v === undefined ? null : Number(v);
        };
        if (sortKey === 'tir' || sortKey === 'paridad' || sortKey === 'volumen') {
          const va = valor(a);
          const vb = valor(b);
          if (va === null && vb !== null) return 1;
          if (vb === null && va !== null) return -1;
          if (va !== null && vb !== null && va !== vb) return (va - vb) * f;
          return collator.compare(a.ticker, b.ticker);
        }
        const porClave =
          sortKey === 'vencimiento'
            ? a.fechaVencimiento.localeCompare(b.fechaVencimiento)
            : collator.compare(a.ticker, b.ticker);
        return porClave * f || collator.compare(a.ticker, b.ticker);
      });
  }, [todas, aplicado, sortKey, sortDirection, fechaHoy, analisisPorId]);

  const filtros = [
    aplicado.texto.trim() && { key: 'texto', label: 'Buscar', value: aplicado.texto.trim() },
    aplicado.estado !== 'todas' && {
      key: 'estado',
      label: 'Estado',
      value: NOMBRE_ESTADO[aplicado.estado],
    },
  ].filter(Boolean) as FiltroAplicado[];

  const quitarFiltro = (key: string) => {
    const limpiar = (f: Filtros): Filtros =>
      key === 'texto' ? { ...f, texto: '' } : { ...f, estado: 'todas' };
    setAplicado(limpiar);
    setBorrador(limpiar);
  };

  const accion = useMutation({
    mutationFn: async ({ tipo, on }: NonNullable<typeof confirmar>) => {
      if (tipo === 'eliminar') await onsApi.eliminar(on.id);
      else await onsApi.editar(on.id, guardarDesdeON(on, { publicada: tipo === 'publicar' }));
      return tipo;
    },
    onSuccess: (tipo) => {
      toast.success(
        tipo === 'eliminar'
          ? 'ON eliminada'
          : tipo === 'publicar'
            ? 'ON publicada'
            : 'La ON dejó de verse en la web',
      );
      void qc.invalidateQueries({ queryKey: CLAVE_ONS });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setConfirmar(null),
  });

  // Toda la fila abre el detalle; los botones de acciones no.
  const acciones = (o: ONAdmin) => (
    <div
      className="flex items-center justify-end gap-2"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Button variant="outline" size="sm" asChild title="Editar">
        <Link to={`/bonds/${o.id}/edit`} aria-label={`Editar ${o.ticker}`}>
          <Edit className="h-4 w-4" />
        </Link>
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setCargandoPrecio(o)}
        title="Cargar precio"
        aria-label={`Cargar precio de ${o.ticker}`}
      >
        <DollarSign className="h-4 w-4" />
      </Button>
      {o.publicada ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmar({ tipo: 'ocultar', on: o })}
          title="Sacar de la web"
          aria-label={`Sacar de la web ${o.ticker}`}
        >
          <EyeOff className="h-4 w-4" />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmar({ tipo: 'publicar', on: o })}
          title="Publicar"
          aria-label={`Publicar ${o.ticker}`}
        >
          <Send className="h-4 w-4" />
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirmar({ tipo: 'eliminar', on: o })}
        title="Eliminar"
        aria-label={`Eliminar ${o.ticker}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );

  const sinNada = ons.isSuccess && todas.length === 0;

  return (
    <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.obligaciones}
        breadcrumbs={[{ label: 'Obligaciones negociables' }]}
        title="Obligaciones negociables"
      />

      {sinNada ? (
        <PantallaVacia
          icono={Landmark}
          titulo="Todavía no hay obligaciones negociables"
          texto="Cargá cada ON con su ficha y su cronograma de pagos. Los usuarios Premium las ven en la web con su TIR al último precio."
          accion={
            <Button onClick={() => navigate('/bonds/new')}>
              <Plus className="h-4 w-4" />
              Cargar la primera ON
            </Button>
          }
        />
      ) : (
        <>
          <PreciosAutomaticosCard />
          <Card>
            <CardContent className="pt-4 sm:pt-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAplicado(borrador);
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="on-texto" className="eyebrow">
                    Ticker, nombre o emisor
                  </Label>
                  <Input
                    id="on-texto"
                    value={borrador.texto}
                    onChange={(e) => setBorrador((b) => ({ ...b, texto: e.target.value }))}
                    placeholder="Ej.: YMCXO"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1">
                    <Label htmlFor="on-estado" className="eyebrow">
                      Estado
                    </Label>
                    <Ayuda etiqueta="Qué es cada estado">{AYUDA_CAMPO.onFiltroEstado}</Ayuda>
                  </div>
                  <Select
                    value={borrador.estado}
                    onValueChange={(v) => setBorrador((b) => ({ ...b, estado: v as Estado }))}
                  >
                    <SelectTrigger id="on-estado" className="text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(NOMBRE_ESTADO) as Estado[]).map((e) => (
                        <SelectItem key={e} value={e}>
                          {NOMBRE_ESTADO[e]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </form>
              <FiltrosAplicados
                filtros={filtros}
                onQuitar={quitarFiltro}
                onLimpiar={() => {
                  setAplicado(SIN_FILTROS);
                  setBorrador(SIN_FILTROS);
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-end">
              <Button
                variant="outline"
                onClick={() => setPegando(true)}
                disabled={vigentes.length === 0}
                className="w-full sm:w-auto"
              >
                <ClipboardPaste className="h-4 w-4" />
                Pegar precios
              </Button>
              <Button onClick={() => navigate('/bonds/new')} className="w-full sm:w-auto">
                <Plus className="h-4 w-4" />
                Nueva ON
              </Button>
            </CardHeader>
            <CardContent>
              <EstadoListado
                cargando={ons.isPending}
                error={ons.error}
                vacio={lista.length === 0}
                textoVacio="No hay ONs con esos filtros"
                onReintentar={() => void ons.refetch()}
              >
                {isMobile ? (
                  <div className="space-y-4">
                    {lista.map((o) => {
                      const an = analisisPorId.get(o.id) ?? null;
                      return (
                        <Card
                          key={o.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`Ver ${o.ticker}`}
                          onClick={() => setViendo(o)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setViendo(o);
                            }
                          }}
                          className="cursor-pointer transition hover:bg-accent/40"
                        >
                          <CardContent className="space-y-3 pt-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <p className="font-medium">
                                  {o.ticker}
                                  <MarcasON on={o} />
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  <ClasificacionMarca clasificacion={o.emisor.clasificacion} /> ·{' '}
                                  {o.emisor.nombre} · vence {fechaCorta(o.fechaVencimiento)}
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <TirCelda analisis={an} />
                                <p className="text-[10px] uppercase text-muted-foreground">TIR</p>
                              </div>
                            </div>
                            <div className="flex items-start justify-between gap-3">
                              <LeyYPago on={o} />
                              <ParidadCelda paridad={an?.paridad ?? null} />
                            </div>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-muted-foreground">
                                Calificación {o.calificacion ?? 'sin dato'}
                              </span>
                              <VolumenCelda on={o} />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <EstadoONBadge on={o} />
                              {acciones(o)}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableHead
                          label="Ticker"
                          sortKey="ticker"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <SortableHead
                          label="Vencimiento"
                          sortKey="vencimiento"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <TableHead className="eyebrow">Ley y pago</TableHead>
                        <TableHead>Calificación</TableHead>
                        <SortableHead
                          label="Volumen operado"
                          sortKey="volumen"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                          className="text-right"
                        />
                        <SortableHead
                          label="TIR"
                          sortKey="tir"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                          className="text-right"
                        />
                        <SortableHead
                          label="Paridad"
                          sortKey="paridad"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                          className="text-right"
                        />
                        <TableHead className="text-center">Estado</TableHead>
                        <TableHead className="text-center">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lista.map((o) => {
                        const an = analisisPorId.get(o.id) ?? null;
                        return (
                          <TableRow
                            key={o.id}
                            tabIndex={0}
                            aria-label={`Ver ${o.ticker}`}
                            onClick={() => setViendo(o)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') setViendo(o);
                            }}
                            className="cursor-pointer"
                          >
                            <TableCell>
                              <span className="font-medium">{o.ticker}</span>
                              <MarcasON on={o} />
                              <span className="block text-xs text-muted-foreground">
                                <ClasificacionMarca clasificacion={o.emisor.clasificacion} /> ·{' '}
                                {o.emisor.nombre}
                              </span>
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {fechaCorta(o.fechaVencimiento)}
                            </TableCell>
                            <TableCell>
                              <LeyYPago on={o} />
                            </TableCell>
                            <TableCell className="text-sm">
                              {o.calificacion ?? <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell className="text-right">
                              <VolumenCelda on={o} />
                            </TableCell>
                            <TableCell className="text-right">
                              <TirCelda analisis={an} />
                            </TableCell>
                            <TableCell className="text-right">
                              <ParidadCelda paridad={an?.paridad ?? null} />
                            </TableCell>
                            <TableCell className="text-center">
                              <EstadoONBadge on={o} />
                            </TableCell>
                            <TableCell>{acciones(o)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </EstadoListado>
            </CardContent>
          </Card>
        </>
      )}

      <ONSheet on={viendo} onOpenChange={(open) => !open && setViendo(null)} />
      <PrecioONDialog
        on={cargandoPrecio}
        onOpenChange={(open) => !open && setCargandoPrecio(null)}
      />
      <PegarPreciosDialog abierto={pegando} ons={vigentes} onOpenChange={setPegando} />

      <AlertDialog open={Boolean(confirmar)} onOpenChange={(open) => !open && setConfirmar(null)}>
        <AlertDialogContent>
          {confirmar && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {confirmar.tipo === 'publicar'
                    ? `¿Publicar ${confirmar.on.ticker}?`
                    : confirmar.tipo === 'ocultar'
                      ? `¿Sacar ${confirmar.on.ticker} de la web?`
                      : `¿Eliminar ${confirmar.on.ticker}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmar.tipo === 'publicar'
                    ? confirmar.on.precio
                      ? 'La van a ver en el analizador los usuarios Premium, con la TIR a su último precio.'
                      : 'La van a ver en el analizador los usuarios Premium. Todavía no tiene precio, así que se ve sin TIR hasta que cargues uno.'
                    : confirmar.tipo === 'ocultar'
                      ? 'Deja de verse en el analizador. Sus datos y precios quedan guardados.'
                      : 'Se borra para siempre, con su cronograma y sus precios. No se puede deshacer.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={accion.isPending}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  disabled={accion.isPending}
                  onClick={(e) => {
                    e.preventDefault();
                    accion.mutate(confirmar);
                  }}
                  className={
                    confirmar.tipo === 'eliminar'
                      ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                      : undefined
                  }
                >
                  {confirmar.tipo === 'publicar'
                    ? 'Publicar'
                    : confirmar.tipo === 'ocultar'
                      ? 'Sacar de la web'
                      : 'Eliminar'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Obligaciones;
