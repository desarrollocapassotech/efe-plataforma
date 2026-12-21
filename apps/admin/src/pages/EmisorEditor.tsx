import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import {
  GuardarEmisorSchema,
  type ClasificacionEmisor,
  type EmisorAdmin,
} from '@efe/shared/schemas';
import { hoy } from '@efe/shared/fechas';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_CAMPO, AYUDA_PANTALLA } from '@/lib/ayudas';
import { EstadoListado } from '@/components/plataforma/comunes';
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
import { Textarea } from '@/components/ui/textarea';
import { ClasificacionMarca } from '@/components/obligaciones/ClasificacionMarca';
import {
  CLASIFICACIONES_EMISOR,
  CLAVE_EMISORES,
  CLAVE_ONS,
  LIMITES_ON,
  emisoresApi,
} from '@/lib/obligaciones';
import { Ayuda } from '@/components/Ayuda';

type Form = {
  nombre: string;
  sector: string;
  clasificacion: ClasificacionEmisor | 'NINGUNA';
  criterio: string;
  clasificadoEn: string;
};
type Campo = keyof Form;

const desdeEmisor = (e: EmisorAdmin | null): Form => ({
  nombre: e?.nombre ?? '',
  sector: e?.sector ?? '',
  clasificacion: e?.clasificacion ?? 'NINGUNA',
  criterio: e?.criterio ?? '',
  clasificadoEn: e?.clasificadoEn ?? '',
});

const ErrorCampo = ({ texto }: { texto?: string }) =>
  texto ? <p className="text-xs text-destructive">{texto}</p> : null;

/** Alta y edición de un emisor (`/issuers/new`, `/issuers/:id/edit`). */
export const EmisorEditor = () => {
  const { id } = useParams<{ id: string }>();
  const emisores = useQuery({
    queryKey: CLAVE_EMISORES,
    queryFn: emisoresApi.listar,
    enabled: Boolean(id),
    refetchOnWindowFocus: false,
  });
  const existente = id ? emisores.data?.find((e) => e.id === id) : undefined;

  if (id && !existente) {
    return (
      <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
        <PageHeader
          ayuda={AYUDA_PANTALLA.editorEmisor}
          breadcrumbs={[{ label: 'Emisores', to: '/issuers' }, { label: 'Editar' }]}
          title="Editar emisor"
        />
        <Card>
          <CardContent className="pt-6">
            <EstadoListado
              cargando={emisores.isPending}
              error={emisores.error}
              vacio={emisores.isSuccess}
              textoVacio="No encontramos ese emisor"
              onReintentar={() => void emisores.refetch()}
            >
              {null}
            </EstadoListado>
          </CardContent>
        </Card>
      </div>
    );
  }
  return <FormularioEmisor key={id ?? 'nuevo'} emisor={existente ?? null} />;
};

const FormularioEmisor = ({ emisor }: { emisor: EmisorAdmin | null }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>(() => desdeEmisor(emisor));
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});

  const set = <K extends Campo>(campo: K, valor: Form[K]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const guardar = useMutation({
    mutationFn: async () => {
      const r = GuardarEmisorSchema.safeParse({
        nombre: form.nombre,
        sector: form.sector,
        clasificacion: form.clasificacion === 'NINGUNA' ? null : form.clasificacion,
        criterio: form.criterio,
        clasificadoEn: form.clasificadoEn || null,
      });
      if (!r.success) {
        const nuevos: Partial<Record<Campo, string>> = {};
        for (const issue of r.error.issues) nuevos[issue.path[0] as Campo] ??= issue.message;
        setErrores(nuevos);
        toast.error('Revisá los campos marcados');
        return null;
      }
      return emisor ? emisoresApi.editar(emisor.id, r.data) : emisoresApi.crear(r.data);
    },
    onSuccess: (guardado) => {
      if (!guardado) return;
      void qc.invalidateQueries({ queryKey: CLAVE_EMISORES });
      // El nombre y el semáforo del emisor también se ven en el listado de ONs.
      void qc.invalidateQueries({ queryKey: CLAVE_ONS });
      toast.success(emisor ? 'Cambios guardados' : 'Emisor cargado');
      navigate('/issuers');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const titulo = emisor ? emisor.nombre : 'Nuevo emisor';
  const clasifica = form.clasificacion !== 'NINGUNA';

  return (
    <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.editorEmisor}
        breadcrumbs={[{ label: 'Emisores', to: '/issuers' }, { label: emisor ? titulo : 'Nuevo' }]}
        title={titulo}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
        className="space-y-4 sm:space-y-6"
      >
        <Card>
          <CardContent className="space-y-4 pt-4 sm:pt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emi-nombre" className="eyebrow">
                  Nombre
                </Label>
                <Input
                  id="emi-nombre"
                  value={form.nombre}
                  maxLength={LIMITES_ON.nombre}
                  onChange={(e) => set('nombre', e.target.value)}
                  placeholder="Ej.: YPF S.A."
                />
                <ErrorCampo texto={errores.nombre} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emi-sector" className="eyebrow">
                  Sector
                </Label>
                <Input
                  id="emi-sector"
                  value={form.sector}
                  maxLength={LIMITES_ON.texto}
                  onChange={(e) => set('sector', e.target.value)}
                  placeholder="Ej.: Petróleo y gas"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 pt-4 sm:pt-6">
            <p className="text-xs text-muted-foreground">
              El semáforo es la lectura de EFE sobre la calidad crediticia del emisor. En la web se
              muestra con la fecha del análisis y el criterio, y no es una recomendación.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="emi-clasificacion" className="eyebrow">
                    Semáforo
                  </Label>
                  <Ayuda etiqueta="Qué es el semáforo">{AYUDA_CAMPO.emiClasificacion}</Ayuda>
                </div>
                <Select
                  value={form.clasificacion}
                  onValueChange={(v) => {
                    set('clasificacion', v as Form['clasificacion']);
                    if (v !== 'NINGUNA' && !form.clasificadoEn) set('clasificadoEn', hoy());
                  }}
                >
                  <SelectTrigger id="emi-clasificacion" className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NINGUNA">Sin clasificar</SelectItem>
                    {CLASIFICACIONES_EMISOR.map((c) => (
                      <SelectItem key={c} value={c}>
                        <ClasificacionMarca clasificacion={c} larga />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {clasifica && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1">
                    <Label htmlFor="emi-fecha" className="eyebrow">
                      Fecha del análisis
                    </Label>
                    <Ayuda etiqueta="Qué es la fecha del análisis">{AYUDA_CAMPO.emiFecha}</Ayuda>
                  </div>
                  <Input
                    id="emi-fecha"
                    type="date"
                    value={form.clasificadoEn}
                    onChange={(e) => set('clasificadoEn', e.target.value)}
                  />
                  <ErrorCampo texto={errores.clasificadoEn} />
                </div>
              )}
            </div>
            {clasifica && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="emi-criterio" className="eyebrow">
                    Criterio
                  </Label>
                  <Ayuda etiqueta="Qué poner en el criterio">{AYUDA_CAMPO.emiCriterio}</Ayuda>
                </div>
                <Textarea
                  id="emi-criterio"
                  rows={5}
                  value={form.criterio}
                  maxLength={LIMITES_ON.criterio}
                  onChange={(e) => set('criterio', e.target.value)}
                  placeholder="En qué te basaste: calificación, deuda, flujo de caja, historial de pagos, sector."
                />
                <ErrorCampo texto={errores.criterio} />
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={guardar.isPending} className="w-full sm:w-auto">
            {guardar.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {emisor ? 'Guardar cambios' : 'Guardar emisor'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default EmisorEditor;
