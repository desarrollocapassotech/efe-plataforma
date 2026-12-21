import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Edit,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CategoriaInforme, InformeAdmin } from '@efe/shared/schemas';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_PANTALLA } from '@/lib/ayudas';
import { PantallaVacia } from '@/components/PantallaVacia';
import { SortableHead, type SortDirection } from '@/components/SortableHead';
import {
  EstadoListado,
  FiltrosAplicados,
  type FiltroAplicado,
} from '@/components/plataforma/comunes';
import { MarkdownInforme } from '@/components/informes/MarkdownInforme';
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
  CATEGORIAS_INFORME,
  CLAVE_INFORMES,
  ETIQUETAS_ACCESO,
  ETIQUETAS_CATEGORIA_INFORME,
  fechaCorta,
  fechaDeInforme,
  informesApi,
} from '@/lib/informes';

type Estado = 'todos' | 'borradores' | 'publicados';
const NOMBRE_ESTADO: Record<Estado, string> = {
  todos: 'Todos',
  borradores: 'Borradores',
  publicados: 'Publicados',
};
type Filtros = { categoria: CategoriaInforme | 'todas'; estado: Estado };
const SIN_FILTROS: Filtros = { categoria: 'todas', estado: 'todos' };

type SortKey = 'fecha' | 'titulo' | 'categoria';
const SORT_LABELS: Record<SortKey, string> = {
  fecha: 'Fecha',
  titulo: 'Título',
  categoria: 'Categoría',
};
const collator = new Intl.Collator('es', { sensitivity: 'base' });

export const EstadoInformeBadge = ({ informe }: { informe: InformeAdmin }) => (
  <Badge
    variant="outline"
    className={
      informe.publicadoEn
        ? 'w-24 justify-center border-success/30 bg-success/10 text-foreground'
        : 'w-24 justify-center border-border bg-muted text-muted-foreground'
    }
  >
    {informe.publicadoEn ? 'Publicado' : 'Borrador'}
  </Badge>
);

const AccesoMarca = ({ informe }: { informe: InformeAdmin }) =>
  informe.acceso === 'PREMIUM' ? (
    <span className="ml-2 bg-gold-light/30 px-1 py-px text-[9px] font-semibold uppercase tracking-wider text-gold">
      Premium
    </span>
  ) : null;

const Fila = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 text-sm">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="min-w-0 break-words">{children}</dd>
  </div>
);

/** Panel lateral con el informe como lo va a leer el usuario. */
const InformeSheet = ({
  informe,
  onOpenChange,
}: {
  informe: InformeAdmin | null;
  onOpenChange: (open: boolean) => void;
}) => (
  <Sheet open={Boolean(informe)} onOpenChange={onOpenChange}>
    <SheetContent className="sm:max-w-2xl">
      {informe && (
        <>
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2">
              <EstadoInformeBadge informe={informe} />
              <AccesoMarca informe={informe} />
            </div>
            <SheetTitle>{informe.titulo}</SheetTitle>
            <SheetDescription>{ETIQUETAS_CATEGORIA_INFORME[informe.categoria]}</SheetDescription>
          </SheetHeader>
          <SheetBody className="space-y-5 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
            <section className="space-y-3 border-t border-border pt-5">
              <h3 className="eyebrow">Datos</h3>
              <dl className="space-y-2">
                <Fila label="Acceso">{ETIQUETAS_ACCESO[informe.acceso]}</Fila>
                <Fila label="Publicado">
                  {informe.publicadoEn ? fechaCorta(informe.publicadoEn) : 'Todavía no'}
                </Fila>
                <Fila label="Última edición">{fechaCorta(informe.actualizadoEn)}</Fila>
              </dl>
            </section>
            <section className="space-y-3 border-t border-border pt-5">
              <h3 className="eyebrow">Resumen</h3>
              <p className="whitespace-pre-wrap text-sm">{informe.resumen}</p>
            </section>
            <section className="space-y-3 border-t border-border pt-5">
              <h3 className="eyebrow">Informe</h3>
              <MarkdownInforme texto={informe.cuerpo} />
            </section>
          </SheetBody>
          <SheetFooter>
            <Button asChild>
              <Link to={`/reports/${informe.id}/edit`}>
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

/** Informes y análisis para la web (Etapa 2). Se crean y editan en página propia. */
export const Informes = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const informes = useQuery({ queryKey: CLAVE_INFORMES, queryFn: informesApi.listar });

  const [borrador, setBorrador] = useState<Filtros>(SIN_FILTROS);
  const [aplicado, setAplicado] = useState<Filtros>(SIN_FILTROS);
  const [sortKey, setSortKey] = useState<SortKey>('fecha');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [viendo, setViendo] = useState<InformeAdmin | null>(null);
  const [confirmar, setConfirmar] = useState<{
    tipo: 'publicar' | 'despublicar' | 'eliminar';
    informe: InformeAdmin;
  } | null>(null);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDirection(key === 'fecha' ? 'desc' : 'asc');
    }
  };

  const todos = useMemo(() => informes.data ?? [], [informes.data]);
  const lista = useMemo(() => {
    const f = sortDirection === 'asc' ? 1 : -1;
    return todos
      .filter((i) => aplicado.categoria === 'todas' || i.categoria === aplicado.categoria)
      .filter((i) =>
        aplicado.estado === 'todos'
          ? true
          : aplicado.estado === 'publicados'
            ? i.publicadoEn !== null
            : i.publicadoEn === null,
      )
      .sort((a, b) => {
        const porClave =
          sortKey === 'fecha'
            ? fechaDeInforme(a).localeCompare(fechaDeInforme(b))
            : sortKey === 'categoria'
              ? collator.compare(
                  ETIQUETAS_CATEGORIA_INFORME[a.categoria],
                  ETIQUETAS_CATEGORIA_INFORME[b.categoria],
                )
              : collator.compare(a.titulo, b.titulo);
        return porClave * f || collator.compare(a.titulo, b.titulo);
      });
  }, [todos, aplicado, sortKey, sortDirection]);

  const filtros = [
    aplicado.categoria !== 'todas' && {
      key: 'categoria',
      label: 'Categoría',
      value: ETIQUETAS_CATEGORIA_INFORME[aplicado.categoria],
    },
    aplicado.estado !== 'todos' && {
      key: 'estado',
      label: 'Estado',
      value: NOMBRE_ESTADO[aplicado.estado],
    },
  ].filter(Boolean) as FiltroAplicado[];

  const quitarFiltro = (key: string) => {
    const limpiar = (f: Filtros): Filtros =>
      key === 'categoria' ? { ...f, categoria: 'todas' } : { ...f, estado: 'todos' };
    setAplicado(limpiar);
    setBorrador(limpiar);
  };

  const accion = useMutation({
    mutationFn: async ({ tipo, informe }: NonNullable<typeof confirmar>) => {
      if (tipo === 'eliminar') await informesApi.eliminar(informe.id);
      else await informesApi.publicar(informe.id, tipo === 'publicar');
      return { tipo, informe };
    },
    onSuccess: ({ tipo }) => {
      toast.success(
        tipo === 'eliminar'
          ? 'Informe eliminado'
          : tipo === 'publicar'
            ? 'Informe publicado'
            : 'El informe volvió a borrador',
      );
      void qc.invalidateQueries({ queryKey: CLAVE_INFORMES });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setConfirmar(null),
  });

  const acciones = (i: InformeAdmin) => (
    <div className="flex items-center justify-end gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setViendo(i)}
        title="Ver"
        aria-label={`Ver ${i.titulo}`}
      >
        <Eye className="h-4 w-4" />
      </Button>
      <Button variant="outline" size="sm" asChild title="Editar">
        <Link to={`/reports/${i.id}/edit`} aria-label={`Editar ${i.titulo}`}>
          <Edit className="h-4 w-4" />
        </Link>
      </Button>
      {i.publicadoEn ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmar({ tipo: 'despublicar', informe: i })}
          title="Volver a borrador"
          aria-label={`Volver a borrador ${i.titulo}`}
        >
          <EyeOff className="h-4 w-4" />
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmar({ tipo: 'publicar', informe: i })}
          title="Publicar"
          aria-label={`Publicar ${i.titulo}`}
        >
          <Send className="h-4 w-4" />
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirmar({ tipo: 'eliminar', informe: i })}
        title="Eliminar"
        aria-label={`Eliminar ${i.titulo}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );

  const sinNada = informes.isSuccess && todos.length === 0;
  const nuevo = (
    <Button onClick={() => navigate('/reports/new')} className="w-full sm:w-auto">
      <Plus className="h-4 w-4" />
      Nuevo informe
    </Button>
  );

  return (
    <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.informes}
        breadcrumbs={[{ label: 'Informes' }]}
        title="Informes"
      />

      {sinNada ? (
        <PantallaVacia
          icono={FileText}
          titulo="Todavía no hay informes"
          texto="Los que publiques los leen los usuarios de la web, filtrados por categoría."
          accion={
            <Button onClick={() => navigate('/reports/new')}>
              <Plus className="h-4 w-4" />
              Escribir el primer informe
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardContent className="pt-4 sm:pt-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAplicado(borrador);
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="inf-categoria" className="eyebrow">
                    Categoría
                  </Label>
                  <Select
                    value={borrador.categoria}
                    onValueChange={(v) =>
                      setBorrador((b) => ({ ...b, categoria: v as Filtros['categoria'] }))
                    }
                  >
                    <SelectTrigger id="inf-categoria" className="text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas</SelectItem>
                      {CATEGORIAS_INFORME.map((c) => (
                        <SelectItem key={c} value={c}>
                          {ETIQUETAS_CATEGORIA_INFORME[c]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inf-estado" className="eyebrow">
                    Estado
                  </Label>
                  <Select
                    value={borrador.estado}
                    onValueChange={(v) => setBorrador((b) => ({ ...b, estado: v as Estado }))}
                  >
                    <SelectTrigger id="inf-estado" className="text-sm">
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
              {nuevo}
            </CardHeader>
            <CardContent>
              <EstadoListado
                cargando={informes.isPending}
                error={informes.error}
                vacio={lista.length === 0}
                textoVacio="No hay informes con esos filtros"
                onReintentar={() => void informes.refetch()}
              >
                {isMobile ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Select value={sortKey} onValueChange={(v) => handleSort(v as SortKey)}>
                        <SelectTrigger className="h-9 flex-1 text-sm" aria-label="Ordenar por">
                          <span className="mr-1 text-muted-foreground">Ordenar por:</span>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                            <SelectItem key={k} value={k}>
                              {SORT_LABELS[k]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 p-0"
                        onClick={() => setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))}
                        aria-label={
                          sortDirection === 'asc' ? 'Orden ascendente' : 'Orden descendente'
                        }
                      >
                        {sortDirection === 'asc' ? (
                          <ArrowUp className="h-4 w-4" />
                        ) : (
                          <ArrowDown className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    {lista.map((i) => (
                      <Card key={i.id}>
                        <CardContent className="space-y-3 pt-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-medium">
                                {i.titulo}
                                <AccesoMarca informe={i} />
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {ETIQUETAS_CATEGORIA_INFORME[i.categoria]} ·{' '}
                                {fechaCorta(fechaDeInforme(i))}
                              </p>
                            </div>
                            <EstadoInformeBadge informe={i} />
                          </div>
                          {acciones(i)}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableHead
                          label="Título"
                          sortKey="titulo"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <SortableHead
                          label="Categoría"
                          sortKey="categoria"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <SortableHead
                          label="Fecha"
                          sortKey="fecha"
                          activeKey={sortKey}
                          direction={sortDirection}
                          onSort={handleSort}
                        />
                        <TableHead className="text-center">Estado</TableHead>
                        <TableHead className="text-center">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lista.map((i) => (
                        <TableRow key={i.id}>
                          <TableCell className="font-medium">
                            {i.titulo}
                            <AccesoMarca informe={i} />
                          </TableCell>
                          <TableCell>{ETIQUETAS_CATEGORIA_INFORME[i.categoria]}</TableCell>
                          <TableCell className="tabular-nums">
                            {fechaCorta(fechaDeInforme(i))}
                          </TableCell>
                          <TableCell className="text-center">
                            <EstadoInformeBadge informe={i} />
                          </TableCell>
                          <TableCell>{acciones(i)}</TableCell>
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

      <InformeSheet informe={viendo} onOpenChange={(open) => !open && setViendo(null)} />

      <AlertDialog open={Boolean(confirmar)} onOpenChange={(open) => !open && setConfirmar(null)}>
        <AlertDialogContent>
          {confirmar && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {confirmar.tipo === 'publicar'
                    ? `¿Publicar "${confirmar.informe.titulo}"?`
                    : confirmar.tipo === 'despublicar'
                      ? `¿Volver a borrador "${confirmar.informe.titulo}"?`
                      : `¿Eliminar "${confirmar.informe.titulo}"?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmar.tipo === 'publicar'
                    ? confirmar.informe.acceso === 'PREMIUM'
                      ? 'Lo van a ver en la web todos los usuarios. Los que no tienen Premium ven solo el título y el resumen.'
                      : 'Lo van a ver en la web todos los usuarios.'
                    : confirmar.tipo === 'despublicar'
                      ? 'Deja de verse en la web. Si lo volvés a publicar, conserva su fecha.'
                      : 'Se borra para siempre, con su texto. No se puede deshacer.'}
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
                    : confirmar.tipo === 'despublicar'
                      ? 'Volver a borrador'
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

export default Informes;
