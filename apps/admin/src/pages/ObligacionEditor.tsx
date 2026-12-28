import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarRange,
  DollarSign,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ETIQUETAS_CAMPO_REVISAR_ON,
  GuardarONSchema,
  type CampoRevisarON,
  type GuardarON,
  type LeyON,
  type MonedaEmisionON,
  type MonedaPagoON,
  type ONAdmin,
  type TipoTasaON,
} from '@efe/shared/schemas';
import {
  armarCronograma,
  describirCuando,
  FRECUENCIAS_PAGO_ON,
  type FrecuenciaPagoON,
} from '@efe/shared/renta-fija';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_CAMPO, AYUDA_PANTALLA } from '@/lib/ayudas';
import { ClasificacionMarca } from '@/components/obligaciones/ClasificacionMarca';
import { PrecioONDialog } from '@/components/obligaciones/PreciosDialogs';
import { EstadoListado, fechaCorta } from '@/components/plataforma/comunes';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import {
  AYUDA_PRECIO,
  CLAVE_EMISORES,
  CLAVE_ONS,
  ETIQUETAS_FRECUENCIA_ON,
  ETIQUETAS_LEY_ON,
  ETIQUETAS_MONEDA_EMISION_ON,
  ETIQUETAS_MONEDA_PAGO_ON,
  ETIQUETAS_TIPO_TASA_ON,
  LEYES_ON,
  LIMITES_ON,
  MONEDAS_EMISION_ON,
  MONEDAS_PAGO_ON,
  TIPOS_TASA_ON,
  emisoresApi,
  guardarDesdeON,
  numero,
  onsApi,
  simboloMoneda,
} from '@/lib/obligaciones';
import { Ayuda } from '@/components/Ayuda';

type Flujo = { fecha: string; interes: string; amortizacion: string };
type Form = {
  ticker: string;
  nombre: string;
  emisorId: string;
  monedaEmision: MonedaEmisionON;
  ley: LeyON;
  fechaEmision: string;
  fechaVencimiento: string;
  tasaAnual: string;
  tipoTasa: TipoTasaON;
  descripcionTasa: string;
  frecuencia: FrecuenciaPagoON;
  amortizacion: string;
  calificacion: string;
  calificadora: string;
  laminaMinima: string;
  notas: string;
  publicada: boolean;
  monedaPago: MonedaPagoON | 'SIN_DATO';
  enMonitor: boolean;
  enCurvaPrincipal: boolean;
  revisar: boolean;
  camposRevisar: CampoRevisarON[];
  origenDatos: string;
  motivoRevision: string;
  flujos: Flujo[];
};
type Campo = Exclude<keyof Form, 'flujos'>;

const VACIO: Form = {
  ticker: '',
  nombre: '',
  emisorId: '',
  monedaEmision: 'USD',
  ley: 'ARGENTINA',
  fechaEmision: '',
  fechaVencimiento: '',
  tasaAnual: '',
  tipoTasa: 'FIJA',
  descripcionTasa: '',
  frecuencia: 'SEMESTRAL',
  amortizacion: '100 % al vencimiento',
  calificacion: '',
  calificadora: '',
  laminaMinima: '',
  notas: '',
  publicada: false,
  monedaPago: 'SIN_DATO',
  enMonitor: false,
  enCurvaPrincipal: false,
  revisar: false,
  camposRevisar: [],
  origenDatos: '',
  motivoRevision: '',
  flujos: [],
};

const desdeON = (on: ONAdmin): Form => {
  const g = guardarDesdeON(on);
  return {
    ...VACIO,
    ...g,
    fechaEmision: g.fechaEmision ?? '',
    monedaPago: g.monedaPago ?? 'SIN_DATO',
    origenDatos: g.origenDatos ?? '',
    motivoRevision: g.motivoRevision ?? '',
    descripcionTasa: g.descripcionTasa ?? '',
    calificacion: g.calificacion ?? '',
    calificadora: g.calificadora ?? '',
    laminaMinima: g.laminaMinima ?? '',
    notas: g.notas ?? '',
    publicada: on.publicada,
    flujos: on.flujos.map((f) => ({ ...f })),
  };
};

/** Campo del formulario que corresponde a cada dato a revisar (los que son de texto). */
const CAMPO_A_REVISAR: Partial<Record<string, CampoRevisarON>> = {
  fechaVencimiento: 'VENCIMIENTO',
  amortizacion: 'AMORTIZACION',
};

/** Coma decimal a punto, para que se pueda escribir "98,5". */
const punto = (v: string) => {
  const t = v.trim();
  return t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
};

const ErrorCampo = ({ texto }: { texto?: string }) =>
  texto ? <p className="text-xs text-destructive">{texto}</p> : null;

/** Alta y edición de una ON con su cronograma (`/bonds/new`, `/bonds/:id/edit`). */
export const ObligacionEditor = () => {
  const { id } = useParams<{ id: string }>();
  const existente = useQuery({
    queryKey: [...CLAVE_ONS, id],
    queryFn: () => onsApi.obtener(id!),
    enabled: Boolean(id),
    refetchOnWindowFocus: false,
  });
  if (id && !existente.data) {
    return (
      <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
        <PageHeader
          ayuda={AYUDA_PANTALLA.editorObligacion}
          breadcrumbs={[{ label: 'Obligaciones negociables', to: '/bonds' }, { label: 'Editar' }]}
          title="Editar ON"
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
  return <FormularioON key={id ?? 'nueva'} on={existente.data ?? null} />;
};

const FormularioON = ({ on: inicial }: { on: ONAdmin | null }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const emisores = useQuery({ queryKey: CLAVE_EMISORES, queryFn: emisoresApi.listar });
  // La ON guardada (con sus precios): se actualiza al guardar o cargar un precio.
  const guardada = useQuery({
    queryKey: [...CLAVE_ONS, inicial?.id],
    queryFn: () => onsApi.obtener(inicial!.id),
    enabled: Boolean(inicial),
    initialData: inicial ?? undefined,
    refetchOnWindowFocus: false,
  }).data;

  const [form, setForm] = useState<Form>(() => (inicial ? desdeON(inicial) : VACIO));
  const [original, setOriginal] = useState<Form>(form);
  const [errores, setErrores] = useState<Partial<Record<Campo | 'flujos', string>>>({});
  const [erroresFlujos, setErroresFlujos] = useState<Record<number, string>>({});
  const [cuotas, setCuotas] = useState('1');
  const [reemplazarCronograma, setReemplazarCronograma] = useState(false);
  const [precioAbierto, setPrecioAbierto] = useState(false);
  const [borrandoPrecio, setBorrandoPrecio] = useState<string | null>(null);

  const hayCambios = JSON.stringify(form) !== JSON.stringify(original);
  useEffect(() => {
    if (!hayCambios) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios]);

  const set = <K extends Campo>(campo: K, valor: Form[K]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };
  /** Ok a un dato a revisar: sale de la lista; con el último ok, la ON deja de estar para revisar. */
  const darOk = (campo: CampoRevisarON, ok: boolean) =>
    setForm((f) => {
      const camposRevisar = ok
        ? f.camposRevisar.filter((c) => c !== campo)
        : [...f.camposRevisar, campo];
      const revisar =
        camposRevisar.length > 0 ? true : f.camposRevisar.length > 0 ? false : f.revisar;
      return { ...f, camposRevisar, revisar };
    });
  /** Los que estaban para revisar al abrir: siguen a la vista (tildados) aunque ya tengan ok. */
  const aRevisarAlAbrir = original.camposRevisar;
  const revisarCampo = (campo: CampoRevisarON) =>
    aRevisarAlAbrir.includes(campo) ? (
      <label
        className={`ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-medium ${
          form.camposRevisar.includes(campo)
            ? 'bg-warning/15 text-warning'
            : 'bg-success/10 text-success'
        }`}
      >
        <Checkbox
          className="h-3.5 w-3.5"
          checked={!form.camposRevisar.includes(campo)}
          onCheckedChange={(v) => darOk(campo, v === true)}
          aria-label={`Ok: ${ETIQUETAS_CAMPO_REVISAR_ON[campo]} revisado`}
        />
        {form.camposRevisar.includes(campo) ? 'Revisar' : 'Ok'}
      </label>
    ) : null;
  const marcoRevisar = (campo: CampoRevisarON) =>
    form.camposRevisar.includes(campo)
      ? 'rounded-md ring-2 ring-warning/50 ring-offset-2 ring-offset-card'
      : '';
  const setFlujos = (flujos: Flujo[]) => {
    setForm((f) => ({ ...f, flujos }));
    setErrores((e) => ({ ...e, flujos: undefined }));
    setErroresFlujos({});
  };
  const setFlujo = (i: number, campo: keyof Flujo, valor: string) =>
    setFlujos(form.flujos.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));

  const armar = () => {
    const n = Number(cuotas);
    if (!form.fechaEmision || !form.fechaVencimiento || !form.tasaAnual.trim()) {
      toast.error('Completá emisión, vencimiento y tasa para armar el cronograma');
      return;
    }
    if (!Number.isInteger(n) || n < 1) {
      toast.error('Las cuotas de amortización tienen que ser un número entero desde 1');
      return;
    }
    try {
      const flujos = armarCronograma({
        fechaEmision: form.fechaEmision,
        fechaVencimiento: form.fechaVencimiento,
        tasaAnual: punto(form.tasaAnual),
        frecuencia: form.frecuencia,
        cuotasAmortizacion: n,
      });
      setFlujos(flujos);
      toast.success(`Cronograma armado: ${flujos.length} pagos. Revisalo contra el prospecto.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo armar el cronograma');
    } finally {
      setReemplazarCronograma(false);
    }
  };

  const validar = (): GuardarON | null => {
    const r = GuardarONSchema.safeParse({
      ...form,
      fechaEmision: form.fechaEmision || null,
      monedaPago: form.monedaPago === 'SIN_DATO' ? null : form.monedaPago,
      origenDatos: form.origenDatos.trim() || null,
      motivoRevision: form.motivoRevision.trim() || null,
      tasaAnual: punto(form.tasaAnual),
      laminaMinima: form.laminaMinima.trim() ? punto(form.laminaMinima) : null,
      flujos: form.flujos.map((f) => ({
        fecha: f.fecha,
        interes: punto(f.interes || '0'),
        amortizacion: punto(f.amortizacion || '0'),
      })),
    });
    if (r.success) {
      setErrores({});
      setErroresFlujos({});
      return r.data;
    }
    const nuevos: Partial<Record<Campo | 'flujos', string>> = {};
    const porFila: Record<number, string> = {};
    for (const issue of r.error.issues) {
      const [campo, fila] = issue.path;
      if (campo === 'flujos' && typeof fila === 'number') porFila[fila] ??= issue.message;
      else nuevos[campo as Campo | 'flujos'] ??= issue.message;
    }
    setErrores(nuevos);
    setErroresFlujos(porFila);
    toast.error('Revisá los campos marcados');
    return null;
  };

  const guardar = useMutation({
    mutationFn: async () => {
      const datos = validar();
      if (!datos) return null;
      return inicial ? onsApi.editar(inicial.id, datos) : onsApi.crear(datos);
    },
    onSuccess: (on) => {
      if (!on) return;
      const nuevo = desdeON(on);
      setForm(nuevo);
      setOriginal(nuevo);
      qc.setQueryData([...CLAVE_ONS, on.id], on);
      void qc.invalidateQueries({ queryKey: CLAVE_ONS, exact: true });
      void qc.invalidateQueries({ queryKey: CLAVE_EMISORES });
      toast.success(inicial ? 'Cambios guardados' : 'ON cargada. Ya podés cargarle el precio.');
      if (!inicial) navigate(`/bonds/${on.id}/edit`, { replace: true });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const borrarPrecio = useMutation({
    mutationFn: (fecha: string) => onsApi.eliminarPrecio(inicial!.id, fecha),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CLAVE_ONS });
      toast.success('Precio eliminado');
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setBorrandoPrecio(null),
  });

  const sumaAmortizacion = form.flujos.reduce(
    (s, f) => s + (Number(punto(f.amortizacion || '0')) || 0),
    0,
  );
  const titulo = inicial ? `${original.ticker} · ${original.nombre}` : 'Nueva ON';
  const emisorElegido = emisores.data?.find((e) => e.id === form.emisorId);

  const campoTexto = (
    campo: Campo,
    label: string,
    opciones: { placeholder?: string; max?: number; tipo?: string; ayuda?: string } = {},
  ) => (
    <div
      className={`space-y-1.5 ${CAMPO_A_REVISAR[campo] ? marcoRevisar(CAMPO_A_REVISAR[campo]) : ''}`}
    >
      <div className="flex items-center gap-2">
        <Label htmlFor={`on-${campo}`} className="eyebrow">
          {label}
        </Label>
        {CAMPO_A_REVISAR[campo] && revisarCampo(CAMPO_A_REVISAR[campo])}
      </div>
      <Input
        id={`on-${campo}`}
        type={opciones.tipo ?? 'text'}
        inputMode={opciones.tipo === 'decimal' ? 'decimal' : undefined}
        value={form[campo] as string}
        maxLength={opciones.max}
        onChange={(e) => set(campo, e.target.value as never)}
        placeholder={opciones.placeholder}
      />
      {opciones.ayuda && <p className="text-xs text-muted-foreground">{opciones.ayuda}</p>}
      <ErrorCampo texto={errores[campo]} />
    </div>
  );

  return (
    <div className="flex-1 space-y-4 p-3 pt-16 sm:space-y-6 sm:p-6 lg:pt-6">
      <PageHeader
        ayuda={AYUDA_PANTALLA.editorObligacion}
        breadcrumbs={[
          { label: 'Obligaciones negociables', to: '/bonds' },
          { label: inicial ? original.ticker : 'Nueva' },
        ]}
        title={titulo}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
        className="space-y-4 sm:space-y-6"
      >
        {aRevisarAlAbrir.length > 0 && (
          <div className="flex gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm sm:p-4">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0 space-y-2">
              <p className="font-medium">
                Para revisar: {aRevisarAlAbrir.length - form.camposRevisar.length} de{' '}
                {aRevisarAlAbrir.length} con ok
                {form.camposRevisar.length === 0 && ' · al guardar deja de estar para revisar'}
              </p>
              <div className="flex flex-wrap gap-2">
                {aRevisarAlAbrir.map((c) => (
                  <span key={c} className="inline-flex items-center gap-1.5">
                    <span className="text-muted-foreground">{ETIQUETAS_CAMPO_REVISAR_ON[c]}</span>
                    {revisarCampo(c)}
                  </span>
                ))}
              </div>
              {form.motivoRevision && (
                <details>
                  <summary className="cursor-pointer text-xs text-muted-foreground">
                    Por qué
                  </summary>
                  <p className="mt-1 whitespace-pre-line text-xs">{form.motivoRevision}</p>
                </details>
              )}
            </div>
          </div>
        )}
        <Card>
          <CardHeader>
            <CardTitle className="eyebrow">Ficha</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
              {campoTexto('ticker', 'Ticker', { placeholder: 'YMCXO', max: 12 })}
              {campoTexto('nombre', 'Nombre', {
                placeholder: 'Ej.: YPF Clase XXV 2031',
                max: LIMITES_ON.nombre,
              })}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="on-emisor" className="eyebrow">
                  Emisor
                </Label>
                <Select value={form.emisorId} onValueChange={(v) => set('emisorId', v)}>
                  <SelectTrigger id="on-emisor" className="text-sm">
                    <SelectValue
                      placeholder={emisores.isPending ? 'Cargando…' : 'Elegí el emisor'}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(emisores.data ?? []).map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {emisorElegido && (
                  <p className="text-xs">
                    <ClasificacionMarca clasificacion={emisorElegido.clasificacion} />
                  </p>
                )}
                {emisores.isSuccess && emisores.data.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Primero cargá el emisor en{' '}
                    <Link to="/issuers/new" className="underline">
                      Emisores
                    </Link>
                    .
                  </p>
                )}
                <ErrorCampo texto={errores.emisorId} />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="on-moneda" className="eyebrow">
                    Moneda
                  </Label>
                  <Ayuda etiqueta="Qué es la moneda">{AYUDA_CAMPO.onMoneda}</Ayuda>
                </div>
                <Select
                  value={form.monedaEmision}
                  onValueChange={(v) => set('monedaEmision', v as MonedaEmisionON)}
                >
                  <SelectTrigger id="on-moneda" className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONEDAS_EMISION_ON.map((m) => (
                      <SelectItem key={m} value={m}>
                        {ETIQUETAS_MONEDA_EMISION_ON[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="on-ley" className="eyebrow">
                    Ley
                  </Label>
                  <Ayuda etiqueta="Qué es la ley">{AYUDA_CAMPO.onLey}</Ayuda>
                </div>
                <Select value={form.ley} onValueChange={(v) => set('ley', v as LeyON)}>
                  <SelectTrigger id="on-ley" className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEYES_ON.map((l) => (
                      <SelectItem key={l} value={l}>
                        {ETIQUETAS_LEY_ON[l]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {campoTexto('fechaEmision', 'Emisión (opcional)', {
                tipo: 'date',
                ayuda: 'Solo hace falta para armar el cronograma automático.',
              })}
              {campoTexto('fechaVencimiento', 'Vencimiento', { tipo: 'date' })}
              {campoTexto('laminaMinima', 'Lámina mínima (VN)', {
                tipo: 'decimal',
                placeholder: '1000',
              })}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {campoTexto('tasaAnual', 'Tasa anual (%)', { tipo: 'decimal', placeholder: '8,5' })}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="on-tipoTasa" className="eyebrow">
                    Tipo de tasa
                  </Label>
                  <Ayuda etiqueta="Qué es el tipo de tasa">{AYUDA_CAMPO.onTipoTasa}</Ayuda>
                </div>
                <Select
                  value={form.tipoTasa}
                  onValueChange={(v) => set('tipoTasa', v as TipoTasaON)}
                >
                  <SelectTrigger id="on-tipoTasa" className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_TASA_ON.map((t) => (
                      <SelectItem key={t} value={t}>
                        {ETIQUETAS_TIPO_TASA_ON[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className={`space-y-1.5 ${marcoRevisar('FRECUENCIA')}`}>
                <div className="flex items-center gap-1">
                  <Label htmlFor="on-frecuencia" className="eyebrow">
                    Pagos
                  </Label>
                  <Ayuda etiqueta="Qué son los pagos">{AYUDA_CAMPO.onPagos}</Ayuda>
                  {revisarCampo('FRECUENCIA')}
                </div>
                <Select
                  value={form.frecuencia}
                  onValueChange={(v) => set('frecuencia', v as FrecuenciaPagoON)}
                >
                  <SelectTrigger id="on-frecuencia" className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FRECUENCIAS_PAGO_ON.map((f) => (
                      <SelectItem key={f} value={f}>
                        {ETIQUETAS_FRECUENCIA_ON[f]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5 sm:max-w-xs">
              <div className="flex items-center gap-1">
                <Label htmlFor="on-monedaPago" className="eyebrow">
                  Se cobra en
                </Label>
                <Ayuda etiqueta="Qué es dónde se cobra">{AYUDA_CAMPO.onSeCobraEn}</Ayuda>
              </div>
              <Select
                value={form.monedaPago}
                onValueChange={(v) => set('monedaPago', v as Form['monedaPago'])}
              >
                <SelectTrigger id="on-monedaPago" className="text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SIN_DATO">Sin dato</SelectItem>
                  {MONEDAS_PAGO_ON.map((m) => (
                    <SelectItem key={m} value={m}>
                      {ETIQUETAS_MONEDA_PAGO_ON[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {form.tipoTasa === 'VARIABLE' &&
              campoTexto('descripcionTasa', 'Cómo se calcula la tasa', {
                placeholder: 'Ej.: Badlar privada + 3 %. La TIR usa la tasa cargada arriba.',
                max: LIMITES_ON.texto,
              })}
            {campoTexto('amortizacion', 'Amortización', {
              placeholder: 'Ej.: 100 % al vencimiento, o 3 cuotas anuales iguales desde 2029',
              max: LIMITES_ON.texto,
            })}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {campoTexto('calificacion', 'Calificación', {
                placeholder: 'Ej.: AA+(arg)',
                max: LIMITES_ON.texto,
              })}
              {campoTexto('calificadora', 'Calificadora', {
                placeholder: 'Ej.: FIX SCR',
                max: LIMITES_ON.texto,
              })}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <Label htmlFor="on-notas" className="eyebrow">
                  Notas para el usuario
                </Label>
                <Ayuda etiqueta="Quién ve las notas">{AYUDA_CAMPO.onNotas}</Ayuda>
              </div>
              <Textarea
                id="on-notas"
                rows={3}
                value={form.notas}
                maxLength={LIMITES_ON.notas}
                onChange={(e) => set('notas', e.target.value)}
                placeholder="Algo que el inversor tenga que saber de esta ON (opcional)."
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.publicada}
                onCheckedChange={(v) => set('publicada', v === true)}
              />
              Publicada: se ve en el analizador de la web
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.enMonitor}
                onCheckedChange={(v) => set('enMonitor', v === true)}
              />
              En el monitor de EFE
              <Ayuda etiqueta="Qué es el monitor">
                Aparece en la vista Monitor de la web y en su calendario de cobros.
              </Ayuda>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.enCurvaPrincipal}
                onCheckedChange={(v) => set('enCurvaPrincipal', v === true)}
              />
              En la curva principal
              <Ayuda etiqueta="Qué es la curva principal">
                Se ve por defecto en la curva de rendimientos de la web. Las demás ONs el cliente
                las puede sumar a mano.
              </Ayuda>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.revisar}
                onCheckedChange={(v) => set('revisar', v === true)}
              />
              Para revisar
              <Ayuda etiqueta="Qué es Para revisar">
                Falta confirmar algún dato contra el prospecto. Es una marca interna: los usuarios
                no la ven.
              </Ayuda>
            </label>
            {form.revisar && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1">
                  <Label htmlFor="on-motivoRevision" className="eyebrow">
                    Qué hay que revisar
                  </Label>
                  <Ayuda etiqueta="Qué poner en qué hay que revisar">{AYUDA_CAMPO.onRevisar}</Ayuda>
                </div>
                <Textarea
                  id="on-motivoRevision"
                  rows={3}
                  value={form.motivoRevision}
                  maxLength={LIMITES_ON.notas}
                  onChange={(e) => set('motivoRevision', e.target.value)}
                  placeholder="Ej.: supusimos que devuelve todo el capital al vencimiento. Confirmá en el prospecto si amortiza antes."
                />
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <Label htmlFor="on-origenDatos" className="eyebrow">
                  De dónde salen los datos (interno)
                </Label>
                <Ayuda etiqueta="Qué poner en de dónde salen los datos">
                  {AYUDA_CAMPO.onOrigen}
                </Ayuda>
              </div>
              <Textarea
                id="on-origenDatos"
                rows={3}
                value={form.origenDatos}
                maxLength={LIMITES_ON.notas}
                onChange={(e) => set('origenDatos', e.target.value)}
                placeholder="Ej.: prospecto de la clase, aviso de resultados del 12/03/2026."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="eyebrow">
                <span className="inline-flex items-center gap-1">
                  Cronograma de pagos{' '}
                  <Ayuda etiqueta="Cómo se carga el cronograma">{AYUDA_CAMPO.onCronograma}</Ayuda>
                  <span className="ml-2 normal-case tracking-normal">
                    {revisarCampo('CRONOGRAMA')}
                  </span>
                </span>
              </CardTitle>
            </div>
            <div className="flex items-end gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="on-cuotas" className="eyebrow">
                  Cuotas de capital
                </Label>
                <Input
                  id="on-cuotas"
                  inputMode="numeric"
                  value={cuotas}
                  onChange={(e) => setCuotas(e.target.value)}
                  className="w-24"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => (form.flujos.length ? setReemplazarCronograma(true) : armar())}
              >
                <CalendarRange className="h-4 w-4" />
                Armar cronograma
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {form.flujos.length === 0 ? (
              <p className="border border-dashed border-border p-4 text-sm text-muted-foreground">
                Armalo con la tasa, la frecuencia y las cuotas de capital (en partes iguales en los
                últimos pagos), o cargá los pagos uno por uno.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] gap-2 text-xs text-muted-foreground">
                  <span>Fecha</span>
                  <span>Interés</span>
                  <span>Amortización</span>
                  <span />
                </div>
                {form.flujos.map((f, i) => (
                  <div key={i} className="space-y-1">
                    <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] gap-2">
                      <Input
                        type="date"
                        value={f.fecha}
                        onChange={(e) => setFlujo(i, 'fecha', e.target.value)}
                        aria-label={`Fecha del pago ${i + 1}`}
                      />
                      <Input
                        inputMode="decimal"
                        value={f.interes}
                        onChange={(e) => setFlujo(i, 'interes', e.target.value)}
                        aria-label={`Interés del pago ${i + 1}`}
                        className="tabular-nums"
                      />
                      <Input
                        inputMode="decimal"
                        value={f.amortizacion}
                        onChange={(e) => setFlujo(i, 'amortizacion', e.target.value)}
                        aria-label={`Amortización del pago ${i + 1}`}
                        className="tabular-nums"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 text-destructive hover:text-destructive"
                        onClick={() => setFlujos(form.flujos.filter((_, j) => j !== i))}
                        aria-label={`Quitar el pago ${i + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <ErrorCampo texto={erroresFlujos[i]} />
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFlujos([
                    ...form.flujos,
                    {
                      fecha: form.flujos.at(-1)?.fecha ?? form.fechaVencimiento,
                      interes: '0',
                      amortizacion: '0',
                    },
                  ])
                }
              >
                <Plus className="h-4 w-4" />
                Agregar pago
              </Button>
              {form.flujos.length > 0 && (
                <span
                  className={`text-xs tabular-nums ${Math.abs(sumaAmortizacion - 100) > 0.01 ? 'text-destructive' : 'text-muted-foreground'}`}
                >
                  La amortización suma {sumaAmortizacion.toFixed(2).replace('.', ',')} de 100
                </span>
              )}
            </div>
            <ErrorCampo texto={errores.flujos} />
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={guardar.isPending || (Boolean(inicial) && !hayCambios)}
            className="w-full sm:w-auto"
          >
            {guardar.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {inicial ? 'Guardar cambios' : 'Guardar ON'}
          </Button>
        </div>
      </form>

      {guardada && (
        <Card>
          <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="eyebrow">
                <span className="inline-flex items-center gap-1">
                  Precios <Ayuda etiqueta="Para qué es el precio">{AYUDA_CAMPO.onPrecios}</Ayuda>
                </span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {AYUDA_PRECIO[guardada.monedaEmision]}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => setPrecioAbierto(true)}
              className="w-full sm:w-auto"
            >
              <DollarSign className="h-4 w-4" />
              Cargar precio
            </Button>
          </CardHeader>
          <CardContent>
            {guardada.precios.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todavía no tiene precios. Cargalo acá o pegá la tabla de cotizaciones desde el
                listado de ONs.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {guardada.precios.map((p) => (
                  <li
                    key={`${p.fecha}-${p.fuente}`}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <span className="tabular-nums">
                      {fechaCorta(p.fecha)} ·{' '}
                      <span className="font-medium">
                        {simboloMoneda(guardada.monedaEmision)} {numero(p.precio)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {p.fuente}, {describirCuando(p.actualizadoEn)}
                      </span>
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setBorrandoPrecio(p.fecha)}
                      aria-label={`Eliminar el precio del ${fechaCorta(p.fecha)}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <PrecioONDialog
        on={precioAbierto && guardada ? guardada : null}
        onOpenChange={(open) => !open && setPrecioAbierto(false)}
      />

      <AlertDialog open={reemplazarCronograma} onOpenChange={setReemplazarCronograma}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Reemplazar el cronograma?</AlertDialogTitle>
            <AlertDialogDescription>
              Se cambian los {form.flujos.length} pagos cargados por los que salen de la tasa y la
              frecuencia. No se guarda hasta que toques Guardar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={armar}>Reemplazar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(borrandoPrecio)}
        onOpenChange={(open) => !open && setBorrandoPrecio(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Eliminar el precio del {borrandoPrecio ? fechaCorta(borrandoPrecio) : ''}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se borran los precios de ese día, el manual y el automático. Si eran los últimos, la
              web pasa a mostrar el precio anterior.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={borrarPrecio.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={borrarPrecio.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (borrandoPrecio) borrarPrecio.mutate(borrandoPrecio);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ObligacionEditor;
