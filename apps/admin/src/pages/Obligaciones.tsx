import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ClipboardPaste,
  DollarSign,
  Edit,
  EyeOff,
  Landmark,
  Plus,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ONAdmin } from '@efe/shared/schemas';
import { compararFechas, hoy } from '@efe/shared/fechas';
import {
  analizarON,
  ETIQUETAS_NIVEL_PARIDAD,
  fechaLiquidacion,
  nivelParidad,
  grupoCalificacion,
  grupoLaminaMinima,
} from '@efe/shared/renta-fija';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_PANTALLA } from '@/lib/ayudas';
import { PantallaVacia } from '@/components/PantallaVacia';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { SortableHead } from '@/components/SortableHead';
import { ClasificacionMarca } from '@/components/obligaciones/ClasificacionMarca';
import { PegarPreciosDialog, PrecioONDialog } from '@/components/obligaciones/PreciosDialogs';
import { PreciosAutomaticosBarra } from '@/components/obligaciones/PreciosAutomaticos';
import { entreElegidas, FiltrosFijos } from '@/components/filtros/BarraFiltros';
import {
  datosLeyYPago,
  LeyYPago,
  LiquidezCelda,
  LiquidezEnLinea,
  SubencabezadosLiquidez,
  SubencabezadosParidad,
  ParidadCelda,
  VolumenDetalle,
} from '@/components/obligaciones/IndicadoresON';
import {
  enRango,
  FiltrosTablaONs,
  SIN_FILTROS_ON,
  type FiltrosON,
  type EstadoFiltroON,
} from '@/components/obligaciones/FiltrosTablaONs';
import { EstadoListado, fechaCorta } from '@/components/plataforma/comunes';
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
import { Card, CardContent } from '@/components/ui/card';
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

/**
 * Estado de la ON como franja de color al costado de la fila, con su explicación al pasar el
 * mouse o tocarla (pedido de Elías: que no ocupe una columna).
 */
const FranjaEstado = ({ on, fecha }: { on: ONAdmin; fecha: string }) => {
  const [color, texto] = vencida(on, fecha)
    ? ['bg-destructive', 'Vencida: ya no se ve en la web.']
    : on.publicada
      ? ['bg-success', 'Publicada: la ven los clientes Premium.']
      : ['bg-muted-foreground/40', 'Borrador: todavía no se ve en la web.'];
  return (
    <span
      role="img"
      aria-label={texto}
      data-tooltip={texto}
      data-tooltip-toque=""
      onClick={(e) => e.stopPropagation()}
      className={`absolute inset-y-1 left-0 w-1.5 cursor-help rounded-r ${color}`}
    />
  );
};

/** Qué quiere decir cada marca, en palabras simples (se ve al pasar el mouse o tocarla). */
export const AYUDA_MARCAS_ON = {
  monitor:
    'Está en el monitor de EFE: la selección de ONs que siguen los clientes Premium, con su propio calendario de cobros.',
  revisar:
    'Algún dato no salió directo de una fuente (por ejemplo, el cronograma de pagos) y hay que confirmarlo con el prospecto. Abrí la ON para ver qué falta. Los clientes no ven esta marca.',
} as const;

/** Marca sutil con su explicación: un ícono chico, el texto aparece al pasar el mouse o tocarlo. */
const Marca = ({
  texto,
  ayuda,
  icono: Icono,
  className,
}: {
  texto: string;
  ayuda: string;
  icono: typeof Star;
  className: string;
}) => (
  <button
    type="button"
    aria-label={`${texto}: ${ayuda}`}
    data-tooltip={`${texto}: ${ayuda}`}
    data-tooltip-toque=""
    className={`inline-flex cursor-help items-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
    onClick={(e) => e.stopPropagation()}
  >
    <Icono className="h-3.5 w-3.5" />
  </button>
);

/** Marcas sutiles junto al ticker: si está en el monitor y si falta revisar algún dato. */
export const MarcasON = ({ on }: { on: ONAdmin }) =>
  on.enMonitor || on.revisar ? (
    <span className="ml-1.5 inline-flex gap-1 align-middle">
      {on.enMonitor && (
        <Marca
          texto="Monitor"
          ayuda={AYUDA_MARCAS_ON.monitor}
          icono={Star}
          className="text-primary/60"
        />
      )}
      {on.revisar && (
        <Marca
          texto="Revisar"
          ayuda={AYUDA_MARCAS_ON.revisar}
          icono={AlertTriangle}
          className="text-warning/80"
        />
      )}
    </span>
  ) : null;

/** Solo para sacar los rótulos de las columnas Ley, Pago, Frec. y Mín. */
const SIN_DATOS_LEY = {
  ley: 'ARGENTINA',
  monedaPago: null,
  frecuencia: 'SEMESTRAL',
  laminaMinima: null,
} as const;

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
      {numero(analisis.tir)}&nbsp;%
    </span>
  ) : (
    <span className="text-muted-foreground">—</span>
  );

/** Un bloque del detalle, con su título chico arriba. */
const Bloque = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h3 className="eyebrow">{titulo}</h3>
    {children}
  </section>
);

/** Un número clave del detalle: título, valor grande y debajo su etiqueta o aclaración. */
const Clave = ({
  titulo,
  valor,
  pie,
  destacado = false,
}: {
  titulo: string;
  valor: React.ReactNode;
  pie?: React.ReactNode;
  destacado?: boolean;
}) => (
  <div className="rounded-lg border border-border p-3">
    <p className="text-xs text-muted-foreground">{titulo}</p>
    <p
      className={`mt-0.5 whitespace-nowrap text-lg font-semibold tabular-nums ${destacado ? 'text-primary' : ''}`}
    >
      {valor}
    </p>
    {pie && <div className="mt-1 text-xs text-muted-foreground">{pie}</div>}
  </div>
);

/** Dato de la ficha: el nombre arriba, chico, y el valor abajo. */
const DatoFicha = ({
  label,
  children,
  ancho = false,
}: {
  label: string;
  children: React.ReactNode;
  ancho?: boolean;
}) => (
  <div className={ancho ? 'col-span-2 sm:col-span-3' : undefined}>
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="text-sm font-medium">{children}</dd>
  </div>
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
  const nivelPar = analisis ? nivelParidad(analisis.paridad) : null;
  return (
    <Sheet open={Boolean(on)} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl">
        {on && (
          <>
            <SheetHeader>
              <EstadoONBadge on={on} />
              <SheetTitle>
                {on.ticker} · {on.nombre}
              </SheetTitle>
              <SheetDescription>
                {on.emisor.clasificacion && (
                  <>
                    <ClasificacionMarca clasificacion={on.emisor.clasificacion} /> ·{' '}
                  </>
                )}
                {on.emisor.nombre}
              </SheetDescription>
            </SheetHeader>
            <SheetBody className="space-y-6">
              {on.revisar && (
                <div className="flex gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                  <p className="whitespace-pre-line">
                    <span className="font-medium">Para revisar: </span>
                    {on.motivoRevision ?? 'Falta confirmar algún dato contra el prospecto.'}
                  </p>
                </div>
              )}

              <Bloque titulo="Con el último precio">
                {analisis && on.precio ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Clave
                      titulo="TIR"
                      destacado
                      valor={analisis.tir ? <>{numero(analisis.tir)}&nbsp;%</> : '—'}
                      pie="Por año, si se cobra todo"
                    />
                    <Clave
                      titulo="Paridad"
                      valor={analisis.paridad ? <>{numero(analisis.paridad)}&nbsp;%</> : '—'}
                      pie={nivelPar ? ETIQUETAS_NIVEL_PARIDAD[nivelPar] : undefined}
                    />
                    <Clave
                      titulo="Precio"
                      valor={`${simboloMoneda(on.monedaEmision)} ${numero(on.precio.precio)}`}
                      pie={
                        <span className={on.precio.fecha === fecha ? undefined : 'text-warning'}>
                          Del {fechaCorta(on.precio.fecha)}
                        </span>
                      }
                    />
                    <Clave
                      titulo="Duration modificada"
                      valor={
                        analisis.durationModificada ? numero(analisis.durationModificada) : '—'
                      }
                      pie="Cuánto se mueve el precio"
                    />
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                    {vencida(on, fecha)
                      ? 'Vencida: ya no tiene TIR.'
                      : 'Todavía no tiene precio. Cargá uno para ver TIR, paridad y liquidez.'}
                  </p>
                )}
                {analisis?.proximoPago && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Próximo pago: </span>
                    <span className="font-medium tabular-nums">
                      {fechaCorta(analisis.proximoPago.fecha)}
                    </span>
                    <span className="text-muted-foreground">
                      {' '}
                      · interés {numero(analisis.proximoPago.interes, 4)} · capital{' '}
                      {numero(analisis.proximoPago.amortizacion, 4)}
                    </span>
                  </p>
                )}
              </Bloque>

              {on.precio && (
                <Bloque titulo="Liquidez (volumen operado ese día)">
                  <VolumenDetalle precio={on.precio} />
                </Bloque>
              )}

              <Bloque titulo="Ficha">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  <DatoFicha label="Moneda">
                    {ETIQUETAS_MONEDA_EMISION_ON[on.monedaEmision]}
                  </DatoFicha>
                  <DatoFicha label="Se cobra en">
                    {on.monedaPago ? ETIQUETAS_MONEDA_PAGO_ON[on.monedaPago] : '—'}
                  </DatoFicha>
                  <DatoFicha label="Ley">{ETIQUETAS_LEY_ON[on.ley]}</DatoFicha>
                  <DatoFicha label="Pagos">{ETIQUETAS_FRECUENCIA_ON[on.frecuencia]}</DatoFicha>
                  <DatoFicha label="Emisión">
                    {on.fechaEmision ? fechaCorta(on.fechaEmision) : '—'}
                  </DatoFicha>
                  <DatoFicha label="Vencimiento">{fechaCorta(on.fechaVencimiento)}</DatoFicha>
                  <DatoFicha label="Calificación">
                    {on.calificacion
                      ? `${on.calificacion}${on.calificadora ? ` (${on.calificadora})` : ''}`
                      : '—'}
                  </DatoFicha>
                  <DatoFicha label="Lámina mínima">
                    {on.laminaMinima ? numero(on.laminaMinima, 0) : '—'}
                  </DatoFicha>
                  <DatoFicha label="Tasa" ancho>
                    {numero(on.tasaAnual)}&nbsp;% anual
                    {on.descripcionTasa ? ` · ${on.descripcionTasa}` : ''}
                  </DatoFicha>
                  <DatoFicha label="Amortización" ancho>
                    {on.amortizacion}
                  </DatoFicha>
                  <DatoFicha label="Monitor de EFE">{on.enMonitor ? 'Sí' : 'No'}</DatoFicha>
                  <DatoFicha label="Curva principal">{on.enCurvaPrincipal ? 'Sí' : 'No'}</DatoFicha>
                </dl>
              </Bloque>

              <Bloque titulo={`Cronograma (${on.flujos.length} pagos)`}>
                <table className="w-full text-sm tabular-nums">
                  <thead>
                    <tr className="text-xs text-muted-foreground">
                      <th className="py-1 text-left font-normal">Fecha</th>
                      <th className="py-1 text-right font-normal">Interés</th>
                      <th className="py-1 text-right font-normal">Capital</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {on.flujos.slice(0, 12).map((f) => (
                      <tr key={f.fecha}>
                        <td className="py-1">{fechaCorta(f.fecha)}</td>
                        <td className="py-1 text-right">{numero(f.interes, 4)}</td>
                        <td className="py-1 text-right">{numero(f.amortizacion, 4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {on.flujos.length > 12 && (
                  <p className="text-xs text-muted-foreground">
                    Y {on.flujos.length - 12} pagos más.
                  </p>
                )}
              </Bloque>

              {on.notas && (
                <Bloque titulo="Notas">
                  <p className="whitespace-pre-wrap text-sm">{on.notas}</p>
                </Bloque>
              )}

              {on.origenDatos && (
                <details className="group rounded-lg border border-border p-3 text-sm">
                  <summary className="cursor-pointer list-none font-medium marker:hidden">
                    De dónde salen los datos
                    <span className="ml-1 text-muted-foreground group-open:hidden">(ver)</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-line text-muted-foreground">{on.origenDatos}</p>
                </details>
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

/** Si la ON está en ese estado (en el filtro, varios estados se suman). */
const cumpleEstado = (o: ONAdmin, estado: EstadoFiltroON, fechaHoy: string) => {
  switch (estado) {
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
  }
};

/** Obligaciones negociables que se analizan en la web (Etapa 3). */

export const Obligaciones = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const ons = useQuery({ queryKey: CLAVE_ONS, queryFn: onsApi.listar });
  const fechaHoy = hoy();

  // Los filtros se aplican solos al elegirlos (sin botón Buscar).
  const [filtros, setFiltros] = useState<FiltrosON>(SIN_FILTROS_ON);
  const { sortKey, sortDirection, handleSort } = useOrdenTabla<SortKey>({
    clave: 'tir',
    direccion: 'desc',
  });
  const [viendo, setViendo] = useState<ONAdmin | null>(null);
  const [cargandoPrecio, setCargandoPrecio] = useState<ONAdmin | null>(null);
  const [pegando, setPegando] = useState(false);
  const [confirmar, setConfirmar] = useState<{
    tipo: 'publicar' | 'ocultar' | 'eliminar';
    on: ONAdmin;
  } | null>(null);

  const todas = useMemo(() => ons.data ?? [], [ons.data]);
  const analisisPorId = useMemo(
    () => new Map(todas.map((o) => [o.id, analisisDe(o, fechaHoy)])),
    [todas, fechaHoy],
  );
  const vigentes = useMemo(() => todas.filter((o) => !vencida(o, fechaHoy)), [todas, fechaHoy]);

  const lista = useMemo(() => {
    const f = sortDirection === 'asc' ? 1 : -1;
    const texto = filtros.ticker.trim().toLowerCase();
    return todas
      .filter(
        (o) => !texto || `${o.ticker} ${o.nombre} ${o.emisor.nombre}`.toLowerCase().includes(texto),
      )
      .filter((o) => entreElegidas(filtros.emisor, o.emisor.nombre))
      .filter((o) => entreElegidas(filtros.sector, o.emisor.sector))
      .filter((o) => entreElegidas(filtros.ley, o.ley))
      .filter((o) => entreElegidas(filtros.calificacion, grupoCalificacion(o.calificacion)))
      .filter((o) => entreElegidas(filtros.lamina, grupoLaminaMinima(o.laminaMinima)))
      .filter((o) => enRango(Number(o.tasaAnual), filtros.interes))
      .filter((o) => {
        const an = analisisPorId.get(o.id);
        return (
          enRango(an?.tir ? Number(an.tir) : null, filtros.tir) &&
          enRango(an?.paridad ? Number(an.paridad) : null, filtros.paridad)
        );
      })
      .filter((o) => enRango(Number(o.fechaVencimiento.slice(0, 4)), filtros.vencimiento))
      .filter(
        (o) =>
          filtros.estado.length === 0 || filtros.estado.some((e) => cumpleEstado(o, e, fechaHoy)),
      )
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
  }, [todas, filtros, sortKey, sortDirection, fechaHoy, analisisPorId]);

  const emisores = useMemo(
    () => [...new Set(todas.map((o) => o.emisor.nombre))].sort(collator.compare),
    [todas],
  );
  const sectores = useMemo(
    () =>
      [...new Set(todas.map((o) => o.emisor.sector).filter((x): x is string => Boolean(x)))].sort(
        collator.compare,
      ),
    [todas],
  );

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
          <FiltrosFijos
            arriba={
              <div className="border-b border-border pb-2">
                <PreciosAutomaticosBarra />
              </div>
            }
            acciones={
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPegando(true)}
                  disabled={vigentes.length === 0}
                >
                  <ClipboardPaste className="h-4 w-4" />
                  Pegar precios
                </Button>
                <Button size="sm" onClick={() => navigate('/bonds/new')}>
                  <Plus className="h-4 w-4" />
                  Nueva ON
                </Button>
              </>
            }
          >
            <FiltrosTablaONs
              filtros={filtros}
              onCambiar={setFiltros}
              emisores={emisores}
              sectores={sectores}
            />
          </FiltrosFijos>

          <Card>
            <CardContent className="pt-2 sm:pt-3">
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
                          className="relative cursor-pointer overflow-hidden transition hover:bg-accent/40"
                        >
                          <FranjaEstado on={o} fecha={fechaHoy} />
                          <CardContent className="space-y-3 pt-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <p className="font-medium">
                                  {o.ticker}
                                  <MarcasON on={o} />
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {o.emisor.clasificacion && (
                                    <>
                                      <ClasificacionMarca clasificacion={o.emisor.clasificacion} />{' '}
                                      ·{' '}
                                    </>
                                  )}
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
                              <LiquidezEnLinea precio={o.precio} />
                            </div>
                            {acciones(o)}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-1.5 p-0" aria-label="Estado" />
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
                        {datosLeyYPago(SIN_DATOS_LEY).map(([rotulo]) => (
                          <TableHead key={rotulo}>{rotulo}</TableHead>
                        ))}
                        <TableHead>Calificación</TableHead>
                        <SortableHead
                          label="Liquidez"
                          debajo={<SubencabezadosLiquidez />}
                          sortKey="volumen"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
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
                          debajo={<SubencabezadosParidad />}
                          sortKey="paridad"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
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
                            <TableCell className="relative w-1.5 p-0">
                              <FranjaEstado on={o} fecha={fechaHoy} />
                            </TableCell>
                            <TableCell className="max-w-[16rem] whitespace-nowrap">
                              <span className="flex min-w-0 items-baseline gap-1.5">
                                <span className="font-medium">{o.ticker}</span>
                                <span
                                  className="min-w-0 truncate text-xs text-muted-foreground"
                                  title={o.emisor.nombre}
                                >
                                  {o.emisor.nombre}
                                </span>
                                <MarcasON on={o} />
                              </span>
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {fechaCorta(o.fechaVencimiento)}
                            </TableCell>
                            {datosLeyYPago(o).map(([rotulo, valor]) => (
                              <TableCell key={rotulo} className="whitespace-nowrap text-sm">
                                {valor}
                              </TableCell>
                            ))}
                            <TableCell className="whitespace-nowrap text-sm">
                              {o.calificacion ?? <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell>
                              <LiquidezCelda precio={o.precio} />
                            </TableCell>
                            <TableCell className="text-right">
                              <TirCelda analisis={an} />
                            </TableCell>
                            <TableCell>
                              <ParidadCelda paridad={an?.paridad ?? null} />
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
