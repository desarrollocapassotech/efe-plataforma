import { useState, useEffect, useMemo } from 'react';
import { BrokerPicker } from '@/components/BrokerPicker';
import {
  FiscalFields,
  fiscalDraftFrom,
  fiscalFromDraft,
  validarFiscal,
  type FiscalDraft,
} from '@/components/FiscalFields';
import {
  SuscripcionFields,
  suscripcionDraftFrom,
  suscripcionFromDraft,
  validarSuscripcion,
  type SuscripcionDraft,
} from '@/components/SuscripcionFields';
import { buildBrokerOptions } from '@/lib/brokers';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { AYUDA_CAMPO, AYUDA_PANTALLA } from '@/lib/ayudas';
import { Save, Trash2 } from 'lucide-react';
import { RichTextEditor, textoPlano } from '@/components/RichTextEditor';
import { EliminarClienteDialog } from '@/components/EliminarClienteDialog';
import { NotasGuardadas } from '@/components/NotasGuardadas';
import type { Note } from '@/types';
import { useDataStore } from '@/stores/dataStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Ayuda } from '@/components/Ayuda';

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  investorProfile: 'Conservador' | 'Moderado' | 'Agresivo';
  objectives: string;
  investmentHorizon: string;
  notes: string;
};

export const ClientForm = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { clients, addClient, updateClient, brokers, planes } = useDataStore();
  const { toast } = useToast();

  const isEditing = id && id !== 'new';
  const existingClient = isEditing ? clients.find((c) => c.id === id) : null;
  const [eliminarAbierto, setEliminarAbierto] = useState(false);
  // Las notas ya guardadas se listan arriba del campo (que solo agrega una nueva) y se editan
  // o borran en el momento, sin tocar el resto del formulario.
  const notasGuardadas = existingClient?.notes ?? [];

  const [formData, setFormData] = useState<FormState>({
    firstName: existingClient?.firstName ?? '',
    lastName: existingClient?.lastName ?? '',
    email: existingClient?.email ?? '',
    phone: existingClient?.phone ?? '',
    // Las opciones del select están en minúsculas (así se guarda); normalizar para que no quede vacío
    investorProfile: (existingClient?.investorProfile?.toLowerCase() ??
      'moderado') as FormState['investorProfile'],
    objectives: existingClient?.objectives ?? '',
    investmentHorizon: existingClient?.investmentHorizon ?? '',
    notes: '',
  });

  // Brokers: selección múltiple, se maneja aparte del resto de campos de texto
  const [selectedBrokers, setSelectedBrokers] = useState<string[]>(existingClient?.brokers ?? []);
  const [brokersError, setBrokersError] = useState('');
  const brokerOptions = useMemo(
    () =>
      buildBrokerOptions(
        brokers.map((b) => b.name),
        existingClient?.brokers ?? [],
      ),
    [brokers, existingClient],
  );

  const [fiscalDraft, setFiscalDraft] = useState<FiscalDraft>(
    fiscalDraftFrom(existingClient?.fiscal),
  );
  const [fiscalError, setFiscalError] = useState('');

  const [suscripcionDraft, setSuscripcionDraft] = useState<SuscripcionDraft>(
    suscripcionDraftFrom(existingClient?.suscripcion),
  );
  const [suscripcionError, setSuscripcionError] = useState('');

  // Si se entra directo a /clients/:id/edit, los clientes llegan después por el listener:
  // se precarga el formulario una sola vez cuando aparece el registro (después no se pisa lo escrito).
  const [cargado, setCargado] = useState(!isEditing || Boolean(existingClient));
  useEffect(() => {
    if (cargado || !existingClient) return;
    setFormData((prev) => ({
      ...prev,
      firstName: existingClient.firstName ?? '',
      lastName: existingClient.lastName ?? '',
      email: existingClient.email ?? '',
      phone: existingClient.phone ?? '',
      investorProfile: (existingClient.investorProfile?.toLowerCase() ??
        'moderado') as FormState['investorProfile'],
      objectives: existingClient.objectives ?? '',
      investmentHorizon: existingClient.investmentHorizon ?? '',
    }));
    setSelectedBrokers(existingClient.brokers ?? []);
    setFiscalDraft(fiscalDraftFrom(existingClient.fiscal));
    setSuscripcionDraft(suscripcionDraftFrom(existingClient.suscripcion));
    setCargado(true);
  }, [existingClient, cargado]);

  const guardarNotas = async (notas: Note[]) => {
    if (!id) return;
    try {
      await updateClient(id, { notes: notas });
    } catch (error) {
      console.error('Error al guardar las notas', error);
      toast({
        title: 'No se pudo guardar la nota',
        description: error instanceof Error ? error.message : 'Probá de nuevo en un rato.',
        variant: 'destructive',
      });
      throw error;
    }
  };

  const handleBrokersChange = (next: string[]) => {
    setSelectedBrokers(next);
    if (next.length > 0) setBrokersError('');
  };

  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [touchedFields, setTouchedFields] = useState<Partial<Record<keyof FormState, boolean>>>({});

  const validateField = (field: keyof FormState, value: FormState[keyof FormState]) => {
    switch (field) {
      case 'firstName':
        return value.trim() ? '' : 'El nombre es requerido';
      case 'lastName':
        return value.trim() ? '' : 'El apellido es requerido';
      case 'email': {
        const trimmedEmail = value.trim();
        if (!trimmedEmail) return 'El email es requerido';
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedEmail)) return 'El email no es válido';
        const duplicateEmail = clients.find(
          (c) => c.email === trimmedEmail && (!isEditing || c.id !== id),
        );
        if (duplicateEmail) {
          return 'Ya existe un cliente con este email';
        }
        return '';
      }
      case 'phone': {
        const trimmedPhone = value.trim();
        if (!trimmedPhone) return 'El teléfono es requerido';
        const phoneRegex = /^\+?[0-9\s()-]{7,20}$/;
        return phoneRegex.test(trimmedPhone)
          ? ''
          : 'Utiliza un formato válido (ej: +54 11 1234-5678)';
      }
      case 'objectives':
        return textoPlano(value) ? '' : 'Los objetivos son requeridos';
      case 'investmentHorizon':
        return value.trim() ? '' : 'El horizonte de inversión es requerido';
      default:
        return '';
    }
  };

  const handleChange = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    if (touchedFields[field] || errors[field]) {
      const errorMessage = validateField(field, value);
      setErrors((prev) => ({ ...prev, [field]: errorMessage }));
    }
  };

  const handleBlur = <K extends keyof FormState>(field: K) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    const errorMessage = validateField(field, formData[field]);
    setErrors((prev) => ({ ...prev, [field]: errorMessage }));
  };

  const validateForm = () => {
    const fieldsToValidate: Array<keyof FormState> = [
      'firstName',
      'lastName',
      'email',
      'phone',
      'objectives',
      'investmentHorizon',
    ];

    const newErrors: Partial<Record<keyof FormState, string>> = {};

    fieldsToValidate.forEach((field) => {
      const errorMessage = validateField(field, formData[field]);
      if (errorMessage) {
        newErrors[field] = errorMessage;
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setTouchedFields((prev) => ({
        ...prev,
        ...fieldsToValidate.reduce(
          (acc, field) => ({ ...acc, [field]: true }),
          {} as Partial<Record<keyof FormState, boolean>>,
        ),
      }));
    }

    setErrors(newErrors);

    const brokersMessage = selectedBrokers.length > 0 ? '' : 'Selecciona al menos un broker';
    setBrokersError(brokersMessage);

    const fiscalMessage = validarFiscal(fiscalDraft);
    setFiscalError(fiscalMessage);

    const suscripcionMessage = validarSuscripcion(suscripcionDraft);
    setSuscripcionError(suscripcionMessage);

    return (
      Object.keys(newErrors).length === 0 &&
      !brokersMessage &&
      !fiscalMessage &&
      !suscripcionMessage
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast({
        title: 'Error de validación',
        description: 'Por favor corrige los errores en el formulario',
        variant: 'destructive',
      });
      return;
    }

    try {
      const noteEntries = formData.notes.trim()
        ? [
            ...(existingClient?.notes ?? []),
            {
              text: formData.notes.trim(),
              date: new Date().toISOString(),
            },
          ]
        : existingClient?.notes;

      const baseData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        investorProfile: formData.investorProfile,
        objectives: formData.objectives,
        investmentHorizon: formData.investmentHorizon,
        brokers: selectedBrokers,
        fiscal: fiscalFromDraft(fiscalDraft),
        suscripcion: suscripcionFromDraft(suscripcionDraft, existingClient?.suscripcion),
      };

      if (isEditing) {
        const updatePayload = {
          ...baseData,
          ...(noteEntries ? { notes: noteEntries } : {}),
        };

        await updateClient(id, updatePayload);
        toast({
          title: 'Cliente actualizado',
          description: 'La información del cliente ha sido actualizada exitosamente',
        });
      } else {
        const notesForNewClient = formData.notes.trim()
          ? [{ text: formData.notes.trim(), date: new Date().toISOString() }]
          : [];

        await addClient({
          ...baseData,
          notes: notesForNewClient,
          lastContact: new Date(),
        });
        toast({
          title: 'Cliente creado',
          description: 'El nuevo cliente ha sido registrado exitosamente',
        });
      }
      navigate('/clients');
    } catch (error) {
      console.error('Error al guardar el cliente', error);
      toast({
        title: 'No se pudo guardar el cliente',
        description: error instanceof Error ? error.message : 'Probá de nuevo en un rato.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 pt-16 lg:pt-6">
      {/* Header */}
      <PageHeader
        ayuda={AYUDA_PANTALLA.formCliente}
        breadcrumbs={
          isEditing && existingClient
            ? [
                { label: 'Clientes', to: '/clients' },
                {
                  label: `${existingClient.firstName} ${existingClient.lastName}`,
                  to: `/clients/${id}`,
                },
                { label: 'Editar' },
              ]
            : [
                { label: 'Clientes', to: '/clients' },
                { label: isEditing ? 'Editar' : 'Nuevo cliente' },
              ]
        }
        title={isEditing ? 'Editar Cliente' : 'Nuevo Cliente'}
      />

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle>Información Personal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">Nombre *</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) => handleChange('firstName', e.target.value)}
                    onBlur={() => handleBlur('firstName')}
                    placeholder="Juan"
                    className={errors.firstName ? 'border-destructive' : ''}
                  />
                  {errors.firstName && (
                    <p className="text-sm text-destructive mt-1">{errors.firstName}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="lastName">Apellido *</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) => handleChange('lastName', e.target.value)}
                    onBlur={() => handleBlur('lastName')}
                    placeholder="Pérez"
                    className={errors.lastName ? 'border-destructive' : ''}
                  />
                  {errors.lastName && (
                    <p className="text-sm text-destructive mt-1">{errors.lastName}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  onBlur={() => handleBlur('email')}
                  placeholder="juan.perez@email.com"
                  className={errors.email ? 'border-destructive' : ''}
                />
                {errors.email && <p className="text-sm text-destructive mt-1">{errors.email}</p>}
              </div>

              <div>
                <Label htmlFor="phone">Teléfono *</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  onBlur={() => handleBlur('phone')}
                  placeholder="+54 11 1234-5678"
                  className={errors.phone ? 'border-destructive' : ''}
                />
                {errors.phone && <p className="text-sm text-destructive mt-1">{errors.phone}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Investment Profile */}
          <Card>
            <CardHeader>
              <CardTitle>Perfil de Inversión</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center gap-1">
                  <Label htmlFor="investorProfile">Perfil de Inversor *</Label>
                  <Ayuda etiqueta="Qué es el perfil de inversor">{AYUDA_CAMPO.cliPerfil}</Ayuda>
                </div>
                <Select
                  value={formData.investorProfile}
                  onValueChange={(value) =>
                    handleChange('investorProfile', value as FormState['investorProfile'])
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conservador">Conservador</SelectItem>
                    <SelectItem value="moderado">Moderado</SelectItem>
                    <SelectItem value="agresivo">Agresivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="brokers">Brokers *</Label>
                <p className="mb-2 text-sm text-muted-foreground">
                  Selecciona uno o más. Si no está en la lista, agrégalo abajo.
                </p>
                <BrokerPicker
                  id="brokers"
                  options={brokerOptions}
                  value={selectedBrokers}
                  onChange={handleBrokersChange}
                  error={brokersError}
                />
              </div>

              <div>
                <Label htmlFor="investmentHorizon">Horizonte de Inversión *</Label>
                <Input
                  id="investmentHorizon"
                  value={formData.investmentHorizon}
                  onChange={(e) => handleChange('investmentHorizon', e.target.value)}
                  onBlur={() => handleBlur('investmentHorizon')}
                  placeholder="Ej: 5-7 años, largo plazo, corto plazo"
                  className={errors.investmentHorizon ? 'border-destructive' : ''}
                />
                {errors.investmentHorizon && (
                  <p className="text-sm text-destructive mt-1">{errors.investmentHorizon}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Datos fiscales: opcionales al dar de alta, necesarios para facturar con Faktia */}
        <Card>
          <CardHeader>
            <CardTitle>
              <span className="inline-flex items-center gap-1">
                Datos fiscales{' '}
                <Ayuda etiqueta="Para qué son los datos fiscales">{AYUDA_CAMPO.cliFiscales}</Ayuda>
              </span>
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Necesarios para emitirle facturas. Podés completarlos ahora o antes de la primera
              factura.
            </p>
          </CardHeader>
          <CardContent>
            <FiscalFields
              value={fiscalDraft}
              onChange={(next) => {
                setFiscalDraft(next);
                if (fiscalError) setFiscalError(validarFiscal(next));
              }}
              error={fiscalError}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <span className="inline-flex items-center gap-1">
                Suscripción{' '}
                <Ayuda etiqueta="Qué es la suscripción">{AYUDA_CAMPO.cliSuscripcion}</Ayuda>
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SuscripcionFields
              value={suscripcionDraft}
              onChange={(next) => {
                setSuscripcionDraft(next);
                if (suscripcionError) setSuscripcionError(validarSuscripcion(next));
              }}
              planes={planes}
              existente={existingClient?.suscripcion}
              error={suscripcionError}
            />
          </CardContent>
        </Card>

        {/* Full-width sections */}
        <Card>
          <CardHeader>
            <CardTitle>Objetivos de Inversión</CardTitle>
          </CardHeader>
          <CardContent>
            <Label htmlFor="objectives">Objetivos *</Label>
            <RichTextEditor
              id="objectives"
              value={formData.objectives}
              onChange={(value) => handleChange('objectives', value)}
              onFieldBlur={() => handleBlur('objectives')}
              placeholder="Describe los objetivos financieros del cliente..."
              error={errors.objectives}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <span className="inline-flex items-center gap-1">
                Notas Internas{' '}
                <Ayuda etiqueta="Quién ve las notas internas">{AYUDA_CAMPO.cliNotas}</Ayuda>
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {existingClient && (
              <NotasGuardadas notas={existingClient.notes ?? []} onGuardar={guardarNotas} />
            )}
            <div className="space-y-2">
              <Label htmlFor="notes">
                {notasGuardadas.length > 0 ? 'Agregar otra nota (opcional)' : 'Nota (opcional)'}
              </Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
                placeholder="Notas adicionales sobre el cliente..."
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                Se suma a las notas del cliente al {isEditing ? 'actualizar' : 'crear'}.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end space-x-4">
          <Button type="button" variant="outline" asChild>
            <Link to="/clients">Cancelar</Link>
          </Button>
          <Button type="submit">
            <Save className="h-4 w-4 mr-2" />
            {isEditing ? 'Actualizar Cliente' : 'Crear Cliente'}
          </Button>
        </div>
      </form>

      {isEditing && existingClient && (
        <>
          <Card className="border-destructive/40">
            <CardHeader>
              <CardTitle>Eliminar cliente</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Borra el cliente y todo lo relacionado (mensajes, documentos propios, suscripción y
                notas). No se puede volver atrás.
              </p>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setEliminarAbierto(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Eliminar cliente
              </Button>
            </CardContent>
          </Card>
          <EliminarClienteDialog
            client={existingClient}
            open={eliminarAbierto}
            onOpenChange={setEliminarAbierto}
            onEliminado={() => navigate('/clients', { replace: true })}
          />
        </>
      )}
    </div>
  );
};
