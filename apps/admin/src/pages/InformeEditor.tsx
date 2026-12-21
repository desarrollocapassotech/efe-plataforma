import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, Save, Send } from 'lucide-react';
import { toast } from 'sonner';
import {
  GuardarInformeSchema,
  LIMITES_INFORME,
  type AccesoInforme,
  type CategoriaInforme,
  type InformeAdmin,
} from '@efe/shared/schemas';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_CAMPO, AYUDA_PANTALLA } from '@/lib/ayudas';
import { MarkdownInforme } from '@/components/informes/MarkdownInforme';
import { EstadoListado } from '@/components/plataforma/comunes';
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
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  CATEGORIAS_INFORME,
  CLAVE_INFORMES,
  ESTRUCTURA_SUGERIDA,
  ETIQUETAS_ACCESO,
  ETIQUETAS_CATEGORIA_INFORME,
  fechaCorta,
  informesApi,
} from '@/lib/informes';
import { Ayuda } from '@/components/Ayuda';

type Form = {
  titulo: string;
  resumen: string;
  cuerpo: string;
  categoria: CategoriaInforme | '';
  acceso: AccesoInforme;
};
type Campo = keyof Form;

const VACIO: Form = { titulo: '', resumen: '', cuerpo: '', categoria: '', acceso: 'TODOS' };

const desdeInforme = (i: InformeAdmin): Form => ({
  titulo: i.titulo,
  resumen: i.resumen,
  cuerpo: i.cuerpo,
  categoria: i.categoria,
  acceso: i.acceso,
});

const iguales = (a: Form, b: Form) => (Object.keys(a) as Campo[]).every((k) => a[k] === b[k]);

const ErrorCampo = ({ texto }: { texto?: string }) =>
  texto ? <p className="text-xs text-destructive">{texto}</p> : null;

/** Alta y edición de un informe, en página propia (`/reports/new`, `/reports/:id/edit`). */
export const InformeEditor = () => {
  const { id } = useParams<{ id: string }>();
  const existente = useQuery({
    queryKey: [...CLAVE_INFORMES, id],
    queryFn: () => informesApi.obtener(id!),
    enabled: Boolean(id),
    // Que volver a la pestaña no traiga datos nuevos mientras se escribe.
    refetchOnWindowFocus: false,
  });

  if (id && !existente.data) {
    return (
      <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
        <PageHeader
          ayuda={AYUDA_PANTALLA.editorInforme}
          breadcrumbs={[{ label: 'Informes', to: '/reports' }, { label: 'Editar' }]}
          title="Editar informe"
        />
        <Card>
          <CardContent className="pt-6">
            <EstadoListado
              cargando={existente.isPending}
              error={existente.error}
              vacio={false}
              textoVacio=""
              onReintentar={() => void existente.refetch()}
            >
              {null}
            </EstadoListado>
          </CardContent>
        </Card>
      </div>
    );
  }
  // El formulario toma los datos una sola vez al montarse: un refetch no pisa lo escrito.
  return <FormularioInforme key={id ?? 'nuevo'} informe={existente.data ?? null} />;
};

const FormularioInforme = ({ informe: inicial }: { informe: InformeAdmin | null }) => {
  const esNuevo = !inicial;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [informe, setInforme] = useState<InformeAdmin | null>(inicial);
  const [form, setForm] = useState<Form>(() => (inicial ? desdeInforme(inicial) : VACIO));
  const [original, setOriginal] = useState<Form>(form);
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [confirmarPublicar, setConfirmarPublicar] = useState(false);

  const hayCambios = !iguales(form, original);
  useEffect(() => {
    if (!hayCambios) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios]);

  const publicado = Boolean(informe?.publicadoEn);

  const set = <K extends Campo>(campo: K, valor: Form[K]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const validar = () => {
    const r = GuardarInformeSchema.safeParse({
      ...form,
      categoria: form.categoria || undefined,
    });
    if (r.success) {
      setErrores({});
      return r.data;
    }
    const nuevos: Partial<Record<Campo, string>> = {};
    for (const issue of r.error.issues) {
      const campo = issue.path[0] as Campo;
      nuevos[campo] ??= campo === 'categoria' ? 'Elegí una categoría' : issue.message;
    }
    setErrores(nuevos);
    toast.error('Revisá los campos marcados');
    return null;
  };

  const guardar = useMutation({
    mutationFn: async ({ publicar }: { publicar: boolean }) => {
      const datos = validar();
      if (!datos) return null;
      let guardado = informe
        ? await informesApi.editar(informe.id, datos)
        : await informesApi.crear(datos);
      if (publicar && !guardado.publicadoEn) {
        guardado = await informesApi.publicar(guardado.id, true);
      }
      return { guardado, publicar };
    },
    onSuccess: (r) => {
      if (!r) return;
      const { guardado, publicar } = r;
      const nuevoForm = desdeInforme(guardado);
      setInforme(guardado);
      setForm(nuevoForm);
      setOriginal(nuevoForm);
      qc.setQueryData([...CLAVE_INFORMES, guardado.id], guardado);
      void qc.invalidateQueries({ queryKey: CLAVE_INFORMES, exact: true });
      toast.success(
        publicar
          ? 'Informe publicado'
          : guardado.publicadoEn
            ? 'Cambios guardados: ya se ven en la web'
            : 'Borrador guardado',
      );
      if (publicar) navigate('/reports');
      else if (esNuevo) navigate(`/reports/${guardado.id}/edit`, { replace: true });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setConfirmarPublicar(false),
  });

  const titulo = esNuevo ? 'Nuevo informe' : original.titulo || 'Editar informe';

  return (
    <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.editorInforme}
        breadcrumbs={[{ label: 'Informes', to: '/reports' }, { label: esNuevo ? 'Nuevo' : titulo }]}
        title={titulo}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate({ publicar: false });
        }}
        className="space-y-4 sm:space-y-6"
      >
        <Card>
          <CardContent className="space-y-4 pt-4 sm:pt-6">
            {informe && (
              <p className="text-xs text-muted-foreground">
                {publicado
                  ? `Publicado el ${fechaCorta(informe.publicadoEn!)}. Los cambios que guardes se ven en la web al momento.`
                  : 'Borrador: no se ve en la web hasta que lo publiques.'}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="inf-titulo" className="eyebrow">
                Título
              </Label>
              <Input
                id="inf-titulo"
                value={form.titulo}
                maxLength={LIMITES_INFORME.titulo}
                onChange={(e) => set('titulo', e.target.value)}
                placeholder="Ej.: Qué pasó con el dólar en noviembre"
              />
              <ErrorCampo texto={errores.titulo} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inf-categoria" className="eyebrow">
                  Categoría
                </Label>
                <Select
                  value={form.categoria}
                  onValueChange={(v) => set('categoria', v as CategoriaInforme)}
                >
                  <SelectTrigger id="inf-categoria" className="text-sm">
                    <SelectValue placeholder="Elegí una categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS_INFORME.map((c) => (
                      <SelectItem key={c} value={c}>
                        {ETIQUETAS_CATEGORIA_INFORME[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <ErrorCampo texto={errores.categoria} />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="inf-acceso" className="eyebrow">
                    Quién lo lee completo
                  </Label>
                  <Ayuda etiqueta="Qué es el acceso">{AYUDA_CAMPO.infAcceso}</Ayuda>
                </div>
                <Select
                  value={form.acceso}
                  onValueChange={(v) => set('acceso', v as AccesoInforme)}
                >
                  <SelectTrigger id="inf-acceso" className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ETIQUETAS_ACCESO) as AccesoInforme[]).map((a) => (
                      <SelectItem key={a} value={a}>
                        {ETIQUETAS_ACCESO[a]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.acceso === 'PREMIUM' && (
                  <p className="text-xs text-muted-foreground">
                    Sin Premium se ve el título y el resumen.
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Label htmlFor="inf-resumen" className="eyebrow">
                    Resumen
                  </Label>
                  <Ayuda etiqueta="Para qué es el resumen">{AYUDA_CAMPO.infResumen}</Ayuda>
                </div>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {form.resumen.length}/{LIMITES_INFORME.resumen}
                </span>
              </div>
              <Textarea
                id="inf-resumen"
                rows={3}
                value={form.resumen}
                maxLength={LIMITES_INFORME.resumen}
                onChange={(e) => set('resumen', e.target.value)}
                placeholder="Dos o tres líneas con lo más importante. Se ve en la lista de informes."
              />
              <ErrorCampo texto={errores.resumen} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <Tabs defaultValue="escribir">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TabsList>
                  <TabsTrigger value="escribir">Escribir</TabsTrigger>
                  <TabsTrigger value="vista">Vista previa</TabsTrigger>
                </TabsList>
                {form.cuerpo.trim() === '' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => set('cuerpo', ESTRUCTURA_SUGERIDA)}
                  >
                    Usar la estructura sugerida
                  </Button>
                )}
              </div>
              <TabsContent value="escribir" className="space-y-1.5">
                <Label htmlFor="inf-cuerpo" className="sr-only">
                  Texto del informe
                </Label>
                <Textarea
                  id="inf-cuerpo"
                  rows={20}
                  value={form.cuerpo}
                  onChange={(e) => set('cuerpo', e.target.value)}
                  className="font-mono text-sm"
                  placeholder="Escribí el informe acá."
                />
                <p className="text-xs text-muted-foreground">
                  Formato: <code>## Subtítulo</code>, <code>**negrita**</code>,{' '}
                  <code>- punto de lista</code>, <code>| tabla | con | columnas |</code>,{' '}
                  <code>&gt; destacado</code>.
                </p>
                <ErrorCampo texto={errores.cuerpo} />
              </TabsContent>
              <TabsContent value="vista">
                <div className="min-h-40 border border-border p-4">
                  {form.titulo && <h2 className="mb-1 text-xl font-semibold">{form.titulo}</h2>}
                  {form.resumen && (
                    <p className="mb-4 text-sm text-muted-foreground">{form.resumen}</p>
                  )}
                  {form.cuerpo.trim() ? (
                    <MarkdownInforme texto={form.cuerpo} />
                  ) : (
                    <p className="text-sm text-muted-foreground">Todavía no hay texto.</p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="submit"
            variant={publicado ? 'default' : 'outline'}
            disabled={guardar.isPending || (!esNuevo && !hayCambios)}
          >
            {guardar.isPending && !confirmarPublicar ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {publicado ? 'Guardar cambios' : 'Guardar borrador'}
          </Button>
          {!publicado && (
            <Button
              type="button"
              disabled={guardar.isPending}
              onClick={() => {
                if (validar()) setConfirmarPublicar(true);
              }}
            >
              <Send className="h-4 w-4" />
              Publicar
            </Button>
          )}
        </div>
      </form>

      <AlertDialog open={confirmarPublicar} onOpenChange={setConfirmarPublicar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Publicar el informe?</AlertDialogTitle>
            <AlertDialogDescription>
              {form.acceso === 'PREMIUM'
                ? 'Lo van a ver en la web todos los usuarios. Los que no tienen Premium ven solo el título y el resumen.'
                : 'Lo van a ver en la web todos los usuarios.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={guardar.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={guardar.isPending}
              onClick={(e) => {
                e.preventDefault();
                guardar.mutate({ publicar: true });
              }}
            >
              {guardar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Publicar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default InformeEditor;
