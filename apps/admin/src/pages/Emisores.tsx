import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Building, Edit, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ClasificacionEmisor, EmisorAdmin } from '@efe/shared/schemas';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_PANTALLA } from '@/lib/ayudas';
import { PantallaVacia } from '@/components/PantallaVacia';
import { SortableHead, type SortDirection } from '@/components/SortableHead';
import { ClasificacionMarca } from '@/components/obligaciones/ClasificacionMarca';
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
  CLASIFICACIONES_EMISOR,
  CLAVE_EMISORES,
  NOMBRE_CORTO_CLASIFICACION,
  emisoresApi,
} from '@/lib/obligaciones';

type FiltroClasificacion = ClasificacionEmisor | 'todas' | 'sin';
type Filtros = { texto: string; clasificacion: FiltroClasificacion };
const SIN_FILTROS: Filtros = { texto: '', clasificacion: 'todas' };

type SortKey = 'nombre' | 'clasificacion' | 'ons';
const ORDEN_CLASIFICACION: Record<string, number> = { VERDE: 0, AMARILLO: 1, ROJO: 2 };
const collator = new Intl.Collator('es', { sensitivity: 'base' });

const EmisorSheet = ({
  emisor,
  onOpenChange,
}: {
  emisor: EmisorAdmin | null;
  onOpenChange: (open: boolean) => void;
}) => (
  <Sheet open={Boolean(emisor)} onOpenChange={onOpenChange}>
    <SheetContent className="sm:max-w-xl">
      {emisor && (
        <>
          <SheetHeader>
            <SheetTitle>{emisor.nombre}</SheetTitle>
            <SheetDescription>{emisor.sector ?? 'Sin sector cargado'}</SheetDescription>
          </SheetHeader>
          <SheetBody className="space-y-5 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
            <Seccion titulo="Clasificación">
              <Dato label="Semáforo">
                <ClasificacionMarca clasificacion={emisor.clasificacion} larga />
              </Dato>
              <Dato label="Fecha del análisis">{fechaCorta(emisor.clasificadoEn)}</Dato>
              <Dato label="ONs cargadas">{emisor.cantidadOns}</Dato>
            </Seccion>
            {emisor.criterio && (
              <section className="space-y-3 border-t border-border pt-5">
                <h3 className="eyebrow">Criterio</h3>
                <p className="whitespace-pre-wrap text-sm">{emisor.criterio}</p>
              </section>
            )}
          </SheetBody>
          <SheetFooter>
            <Button asChild>
              <Link to={`/issuers/${emisor.id}/edit`}>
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

/** Emisores de obligaciones negociables, con su semáforo de calidad crediticia. */
export const Emisores = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const emisores = useQuery({ queryKey: CLAVE_EMISORES, queryFn: emisoresApi.listar });

  const [borrador, setBorrador] = useState<Filtros>(SIN_FILTROS);
  const [aplicado, setAplicado] = useState<Filtros>(SIN_FILTROS);
  const [sortKey, setSortKey] = useState<SortKey>('nombre');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [viendo, setViendo] = useState<EmisorAdmin | null>(null);
  const [eliminando, setEliminando] = useState<EmisorAdmin | null>(null);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const todos = useMemo(() => emisores.data ?? [], [emisores.data]);
  const lista = useMemo(() => {
    const f = sortDirection === 'asc' ? 1 : -1;
    const texto = aplicado.texto.trim().toLowerCase();
    return todos
      .filter((e) => !texto || `${e.nombre} ${e.sector ?? ''}`.toLowerCase().includes(texto))
      .filter((e) =>
        aplicado.clasificacion === 'todas'
          ? true
          : aplicado.clasificacion === 'sin'
            ? e.clasificacion === null
            : e.clasificacion === aplicado.clasificacion,
      )
      .sort((a, b) => {
        const porClave =
          sortKey === 'ons'
            ? a.cantidadOns - b.cantidadOns
            : sortKey === 'clasificacion'
              ? (ORDEN_CLASIFICACION[a.clasificacion ?? ''] ?? 3) -
                (ORDEN_CLASIFICACION[b.clasificacion ?? ''] ?? 3)
              : collator.compare(a.nombre, b.nombre);
        return porClave * f || collator.compare(a.nombre, b.nombre);
      });
  }, [todos, aplicado, sortKey, sortDirection]);

  const filtros = [
    aplicado.texto.trim() && { key: 'texto', label: 'Nombre', value: aplicado.texto.trim() },
    aplicado.clasificacion !== 'todas' && {
      key: 'clasificacion',
      label: 'Semáforo',
      value:
        aplicado.clasificacion === 'sin'
          ? 'Sin clasificar'
          : NOMBRE_CORTO_CLASIFICACION[aplicado.clasificacion],
    },
  ].filter(Boolean) as FiltroAplicado[];

  const quitarFiltro = (key: string) => {
    const limpiar = (f: Filtros): Filtros =>
      key === 'texto' ? { ...f, texto: '' } : { ...f, clasificacion: 'todas' };
    setAplicado(limpiar);
    setBorrador(limpiar);
  };

  const eliminar = useMutation({
    mutationFn: (e: EmisorAdmin) => emisoresApi.eliminar(e.id),
    onSuccess: () => {
      toast.success('Emisor eliminado');
      void qc.invalidateQueries({ queryKey: CLAVE_EMISORES });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setEliminando(null),
  });

  const acciones = (e: EmisorAdmin) => (
    <div className="flex items-center justify-end gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setViendo(e)}
        title="Ver"
        aria-label={`Ver ${e.nombre}`}
      >
        <Eye className="h-4 w-4" />
      </Button>
      <Button variant="outline" size="sm" asChild title="Editar">
        <Link to={`/issuers/${e.id}/edit`} aria-label={`Editar ${e.nombre}`}>
          <Edit className="h-4 w-4" />
        </Link>
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => setEliminando(e)}
        title="Eliminar"
        aria-label={`Eliminar ${e.nombre}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );

  const sinNada = emisores.isSuccess && todos.length === 0;

  return (
    <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.emisores}
        breadcrumbs={[{ label: 'Emisores' }]}
        title="Emisores"
      />

      {sinNada ? (
        <PantallaVacia
          icono={Building}
          titulo="Todavía no hay emisores"
          texto="Cada obligación negociable pertenece a un emisor. Cargalo primero, con su semáforo y el criterio que usaste."
          accion={
            <Button onClick={() => navigate('/issuers/new')}>
              <Plus className="h-4 w-4" />
              Cargar el primer emisor
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardContent className="pt-4 sm:pt-6">
              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  setAplicado(borrador);
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="emi-texto" className="eyebrow">
                    Nombre o sector
                  </Label>
                  <Input
                    id="emi-texto"
                    value={borrador.texto}
                    onChange={(ev) => setBorrador((b) => ({ ...b, texto: ev.target.value }))}
                    placeholder="Ej.: YPF"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emi-clasificacion" className="eyebrow">
                    Semáforo
                  </Label>
                  <Select
                    value={borrador.clasificacion}
                    onValueChange={(v) =>
                      setBorrador((b) => ({ ...b, clasificacion: v as FiltroClasificacion }))
                    }
                  >
                    <SelectTrigger id="emi-clasificacion" className="text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todos</SelectItem>
                      {CLASIFICACIONES_EMISOR.map((c) => (
                        <SelectItem key={c} value={c}>
                          {NOMBRE_CORTO_CLASIFICACION[c]}
                        </SelectItem>
                      ))}
                      <SelectItem value="sin">Sin clasificar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full sm:w-auto">
                  <Search className="h-4 w-4" />
                  Buscar
                </Button>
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
              <Button onClick={() => navigate('/issuers/new')} className="w-full sm:w-auto">
                <Plus className="h-4 w-4" />
                Nuevo emisor
              </Button>
            </CardHeader>
            <CardContent>
              <EstadoListado
                cargando={emisores.isPending}
                error={emisores.error}
                vacio={lista.length === 0}
                textoVacio="No hay emisores con esos filtros"
                onReintentar={() => void emisores.refetch()}
              >
                {isMobile ? (
                  <div className="space-y-4">
                    {lista.map((e) => (
                      <Card key={e.id}>
                        <CardContent className="space-y-3 pt-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-medium">{e.nombre}</p>
                              <p className="text-xs text-muted-foreground">
                                {e.sector ?? 'Sin sector'} · {e.cantidadOns}{' '}
                                {e.cantidadOns === 1 ? 'ON' : 'ONs'}
                              </p>
                            </div>
                            <span className="text-sm">
                              <ClasificacionMarca clasificacion={e.clasificacion} />
                            </span>
                          </div>
                          {acciones(e)}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableHead
                          label="Nombre"
                          sortKey="nombre"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <TableHead>Sector</TableHead>
                        <SortableHead
                          label="Semáforo"
                          sortKey="clasificacion"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <TableHead>Análisis</TableHead>
                        <SortableHead
                          label="ONs"
                          sortKey="ons"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <TableHead className="text-center">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lista.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell className="font-medium">{e.nombre}</TableCell>
                          <TableCell>{e.sector ?? '—'}</TableCell>
                          <TableCell>
                            <ClasificacionMarca clasificacion={e.clasificacion} />
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {fechaCorta(e.clasificadoEn)}
                          </TableCell>
                          <TableCell className="tabular-nums">{e.cantidadOns}</TableCell>
                          <TableCell>{acciones(e)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </EstadoListado>
            </CardContent>
          </Card>
        </>
      )}

      <EmisorSheet emisor={viendo} onOpenChange={(open) => !open && setViendo(null)} />

      <AlertDialog open={Boolean(eliminando)} onOpenChange={(open) => !open && setEliminando(null)}>
        <AlertDialogContent>
          {eliminando && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{`¿Eliminar "${eliminando.nombre}"?`}</AlertDialogTitle>
                <AlertDialogDescription>
                  {eliminando.cantidadOns > 0
                    ? `Tiene ${eliminando.cantidadOns} ${eliminando.cantidadOns === 1 ? 'ON cargada' : 'ONs cargadas'}. Para eliminarlo, primero eliminá o pasá a otro emisor sus ONs.`
                    : 'Se borra para siempre, con su clasificación y criterio. No se puede deshacer.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={eliminar.isPending}>
                  {eliminando.cantidadOns > 0 ? 'Entendido' : 'Cancelar'}
                </AlertDialogCancel>
                {eliminando.cantidadOns === 0 && (
                  <AlertDialogAction
                    disabled={eliminar.isPending}
                    onClick={(ev) => {
                      ev.preventDefault();
                      eliminar.mutate(eliminando);
                    }}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Eliminar
                  </AlertDialogAction>
                )}
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Emisores;
