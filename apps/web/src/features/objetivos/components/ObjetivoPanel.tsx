import { comparar, esCero, formatearMoneda, type Moneda } from '@efe/shared/dinero';
import { hoy, periodoDe } from '@efe/shared/fechas';
import {
  PorcentajeIngresosSchema,
  UBICACIONES_SUGERIDAS,
  type Objetivo,
} from '@efe/shared/schemas';
import { Archive, CheckCircle2, Lightbulb, Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Ayuda } from '@/components/Ayuda';
import { EmojiPicker } from '@/components/EmojiPicker';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Confirmacion } from '@/components/ui/confirmacion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Panel, PieFijo } from '@/components/ui/panel';
import { useEvolucion } from '@/features/dashboard/hooks';
import { ErrorFormulario } from '@/features/movimientos/components/Selectores';
import { cn } from '@/lib/utils';
import { useActualizarObjetivo, useBorrarObjetivo, useCrearObjetivo } from '../hooks';
import { fondoSugerido, gastoPromedio, PLANTILLAS, type ClavePlantilla } from '../plantillas';

interface ObjetivoPanelProps {
  abierto: boolean;
  onCerrar: () => void;
  objetivo: Objetivo | null;
}

/** Alta (primero se elige una plantilla) o edición de un objetivo. */
export function ObjetivoPanel({ abierto, onCerrar, objetivo }: ObjetivoPanelProps) {
  const [plantilla, setPlantilla] = useState<ClavePlantilla | null>(null);
  const cerrar = () => {
    onCerrar();
    setPlantilla(null);
  };
  const enPlantillas = !objetivo && !plantilla;

  return (
    <Panel
      abierto={abierto}
      onAbiertoChange={(a) => !a && cerrar()}
      titulo={
        objetivo ? 'Editar objetivo' : enPlantillas ? '¿Para qué querés ahorrar?' : 'Nuevo objetivo'
      }
    >
      {abierto &&
        (enPlantillas ? (
          <div className="grid grid-cols-2 gap-2">
            {PLANTILLAS.map((p) => (
              <button
                key={p.clave}
                type="button"
                onClick={() => setPlantilla(p.clave)}
                className="flex flex-col items-start gap-1 rounded-lg border px-3 py-3 text-left transition hover:bg-accent"
              >
                <span className="text-2xl" aria-hidden>
                  {p.icono}
                </span>
                <span className="text-sm font-medium">{p.nombre}</span>
                <span className="text-xs text-muted-foreground">{p.ayuda}</span>
              </button>
            ))}
          </div>
        ) : (
          <Formulario
            key={objetivo?.id ?? plantilla ?? 'nuevo'}
            objetivo={objetivo}
            plantilla={plantilla}
            onListo={cerrar}
          />
        ))}
    </Panel>
  );
}

function Formulario({
  objetivo,
  plantilla,
  onListo,
}: {
  objetivo: Objetivo | null;
  plantilla: ClavePlantilla | null;
  onListo: () => void;
}) {
  const navigate = useNavigate();
  const base = PLANTILLAS.find((p) => p.clave === plantilla);
  const [nombre, setNombre] = useState(
    objetivo?.nombre ?? (base && base.clave !== 'otro' ? base.nombre : ''),
  );
  const [icono, setIcono] = useState(objetivo?.icono ?? base?.icono ?? '🎯');
  const [monto, setMonto] = useState(objetivo?.montoObjetivo ?? '');
  // Solo al crear: lo que ya tenía ahorrado (no cuenta como puesto en el mes).
  const [ahorroInicial, setAhorroInicial] = useState('');
  // En pesos salvo que el objetivo sea ahorrar en dólares (caso puntual).
  const [moneda, setMoneda] = useState<Moneda>(objetivo?.moneda ?? 'ARS');
  const [fecha, setFecha] = useState(objetivo?.fechaObjetivo ?? '');
  const [planeado, setPlaneado] = useState(objetivo?.aporteMensualPlaneado ?? '');
  // Aporte mensual: monto fijo o porcentaje de los ingresos (uno u otro, opcional).
  const [modoAporte, setModoAporte] = useState<'MONTO' | 'PORCENTAJE'>(
    objetivo?.porcentajeIngresos ? 'PORCENTAJE' : 'MONTO',
  );
  // "10.00" → "10" para editar.
  const [porcentaje, setPorcentaje] = useState(
    objetivo?.porcentajeIngresos ? String(Number(objetivo.porcentajeIngresos)) : '',
  );
  const [ubicacion, setUbicacion] = useState(objetivo?.ubicacion ?? '');
  const conMonto = Boolean(monto) && !esCero(monto || '0');
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  const crear = useCrearObjetivo();
  const actualizar = useActualizarObjetivo();
  const borrar = useBorrarObjetivo();
  const guardando = crear.isPending || actualizar.isPending;

  // Fondo de emergencia: 3 a 6 meses del gasto promedio (6 meses cerrados + el actual).
  const esEmergencia = plantilla === 'emergencia';
  const mesActual = periodoDe(hoy());
  const evolucion = useEvolucion(7, mesActual);
  const serie = evolucion.data?.monedas.find((m) => m.moneda === moneda)?.meses ?? [];
  const promedio = esEmergencia ? gastoPromedio(serie, mesActual) : null;

  const guardar = async () => {
    setError(null);
    if (!nombre.trim()) return setError('Falta ingresar nombre');
    if (conMonto && fecha && fecha <= hoy())
      return setError('La fecha tiene que ser más adelante.');
    const pct = modoAporte === 'PORCENTAJE' ? porcentaje.trim().replace(',', '.') : '';
    if (pct && !PorcentajeIngresosSchema.safeParse(pct).success) {
      return setError('El porcentaje tiene que ser mayor a 0 y hasta 100 (ej. 10 o 2,5).');
    }
    const datos = {
      nombre: nombre.trim(),
      icono,
      // Sin monto es un objetivo sin meta: solo se va sumando (y entonces no lleva fecha).
      montoObjetivo: conMonto ? monto : null,
      moneda,
      fechaObjetivo: conMonto && fecha ? fecha : null,
      aporteMensualPlaneado:
        modoAporte === 'MONTO' && planeado && !esCero(planeado) ? planeado : null,
      porcentajeIngresos: pct || null,
      ubicacion: ubicacion.trim() || null,
    };
    try {
      if (objetivo) {
        await actualizar.mutateAsync({ id: objetivo.id, datos });
        toast.success('Objetivo actualizado');
        onListo();
      } else {
        const creado = await crear.mutateAsync({
          ...datos,
          ahorroInicial: ahorroInicial && !esCero(ahorroInicial) ? ahorroInicial : null,
        });
        toast.success('¡Objetivo creado!');
        onListo();
        void navigate(`/objetivos/${creado.id}`);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const cambiarEstado = async (estado: 'ACTIVO' | 'CUMPLIDO' | 'ARCHIVADO') => {
    if (!objetivo) return;
    try {
      await actualizar.mutateAsync({ id: objetivo.id, datos: { estado } });
      toast.success(
        estado === 'CUMPLIDO'
          ? completo
            ? '¡Felicitaciones! 🎉'
            : 'Objetivo terminado'
          : estado === 'ARCHIVADO'
            ? 'Objetivo archivado'
            : 'Objetivo activo de nuevo',
      );
      onListo();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const eliminar = async () => {
    if (!objetivo) return;
    try {
      await borrar.mutateAsync(objetivo.id);
      toast.success('Objetivo eliminado');
      setConfirmar(false);
      onListo();
      void navigate('/objetivos');
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const completo =
    objetivo &&
    objetivo.avance.porcentaje !== null &&
    comparar(objetivo.avance.porcentaje, 100) >= 0;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="objetivo-nombre">Nombre</Label>
        <div className="flex gap-2">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border text-2xl"
            aria-hidden
          >
            {icono}
          </span>
          <Input
            id="objetivo-nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Vacaciones en la costa"
            maxLength={60}
            autoFocus={!objetivo && plantilla === 'otro'}
          />
        </div>
      </div>

      {(plantilla === 'otro' || objetivo) && (
        <div className="space-y-2">
          <span className="text-sm font-medium">Ícono</span>
          <EmojiPicker value={icono} onChange={setIcono} />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="objetivo-monto">¿Cuánto querés ahorrar? (opcional)</Label>
        <MoneyInput
          id="objetivo-monto"
          value={monto}
          onChange={setMonto}
          moneda={moneda}
          tamano="grande"
        />
        <div className="flex gap-2" role="radiogroup" aria-label="Moneda">
          {(['ARS', 'USD'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={moneda === m}
              onClick={() => setMoneda(m)}
              className={cn(
                'h-8 rounded-full border px-3 text-xs font-medium transition',
                moneda === m
                  ? 'border-primary bg-primary/5'
                  : 'text-muted-foreground hover:bg-accent',
              )}
            >
              {m === 'ARS' ? 'Pesos' : 'Dólares'}
            </button>
          ))}
        </div>
      </div>

      {esEmergencia && (
        <div className="space-y-3 rounded-lg bg-muted px-4 py-3 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <Lightbulb className="h-4 w-4 shrink-0 text-gold" aria-hidden />
            <span className="flex-1">Lo ideal: de 3 a 6 meses de gastos</span>
            <Ayuda titulo="Fondo de emergencias">
              <p>
                Es un ahorro reservado para imprevistos, como perder el trabajo, una urgencia médica
                o una reparación inesperada, que te evita endeudarte cuando surgen.
              </p>
              <p>
                Lo recomendable es ahorrar entre 3 y 6 meses de tus gastos básicos, y hasta 12 si
                tus ingresos son variables o inestables.
              </p>
              {promedio && (
                <p>
                  Tus egresos promedian {formatearMoneda(promedio, moneda, { decimales: 0 })} por
                  mes.
                </p>
              )}
            </Ayuda>
          </p>
          {promedio && (
            <>
              <div className="flex flex-wrap gap-2">
                {([3, 6] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMonto(fondoSugerido(promedio, n))}
                    className="rounded-full border bg-card px-3 py-1.5 text-sm font-medium hover:bg-accent"
                  >
                    {n} meses:{' '}
                    {formatearMoneda(fondoSugerido(promedio, n), moneda, { decimales: 0 })}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {!objetivo && (
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            <Label htmlFor="objetivo-inicial">¿Ya tenés algo ahorrado? (opcional)</Label>
            <Ayuda titulo="Ahorro previo">
              <p>Suma al objetivo, pero no se descuenta de lo que te queda este mes.</p>
            </Ayuda>
          </div>
          <MoneyInput
            id="objetivo-inicial"
            value={ahorroInicial}
            onChange={setAhorroInicial}
            moneda={moneda}
          />
        </div>
      )}

      {/* La fecha solo tiene sentido con un monto a ahorrar. */}
      {conMonto && (
        <div className="space-y-2">
          <Label htmlFor="objetivo-fecha">¿Para cuándo? (opcional)</Label>
          <Input
            id="objetivo-fecha"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
        </div>
      )}

      <div className="space-y-2">
        <span className="text-sm font-medium" id="objetivo-aporte">
          ¿Cuánto querés aportar por mes? (opcional)
        </span>
        <div className="flex gap-2" role="radiogroup" aria-labelledby="objetivo-aporte">
          {(
            [
              ['MONTO', 'Monto fijo'],
              ['PORCENTAJE', '% de mis ingresos'],
            ] as const
          ).map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={modoAporte === valor}
              onClick={() => setModoAporte(valor)}
              className={cn(
                'h-9 flex-1 rounded-full border px-3 text-sm font-medium transition',
                modoAporte === valor
                  ? 'border-primary bg-primary/5'
                  : 'text-muted-foreground hover:bg-accent',
              )}
            >
              {texto}
            </button>
          ))}
        </div>
        {modoAporte === 'MONTO' ? (
          <MoneyInput
            id="objetivo-planeado"
            value={planeado}
            onChange={setPlaneado}
            moneda={moneda}
          />
        ) : (
          <div className="relative">
            <Input
              id="objetivo-porcentaje"
              aria-label="Porcentaje de mis ingresos"
              inputMode="decimal"
              value={porcentaje}
              onChange={(e) => setPorcentaje(e.target.value.replace(/[^\d.,]/g, ''))}
              placeholder="Ej. 10"
              className="pr-9"
              maxLength={6}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
              %
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="objetivo-ubicacion">¿Dónde lo tenés? (opcional)</Label>
        <Input
          id="objetivo-ubicacion"
          value={ubicacion}
          onChange={(e) => setUbicacion(e.target.value)}
          placeholder="Ej. Mercado Pago, un bróker, plazo fijo"
          maxLength={60}
        />
        <div className="flex flex-wrap gap-1.5">
          {UBICACIONES_SUGERIDAS.map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={ubicacion === u}
              onClick={() => setUbicacion(ubicacion === u ? '' : u)}
              className={cn(
                'h-8 rounded-full border px-3 text-xs font-medium transition',
                ubicacion === u
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'text-muted-foreground hover:bg-accent',
              )}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <ErrorFormulario mensaje={error} />

      {objetivo && (
        <div className="flex flex-col gap-1 border-t pt-4">
          {objetivo.estado === 'ACTIVO' && (
            <Button type="button" variant="ghost" onClick={() => void cambiarEstado('CUMPLIDO')}>
              <CheckCircle2 /> {completo ? 'Marcar como cumplido' : 'Dar por terminado'}
            </Button>
          )}
          {objetivo.estado === 'ACTIVO' ? (
            <Button type="button" variant="ghost" onClick={() => void cambiarEstado('ARCHIVADO')}>
              <Archive /> Archivar
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => void cambiarEstado('ACTIVO')}>
              <Archive /> Volver a activo
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => setConfirmar(true)}
          >
            <Trash2 /> Eliminar
          </Button>
          <Confirmacion
            abierta={confirmar}
            onAbiertaChange={setConfirmar}
            titulo={`¿Eliminar "${objetivo.nombre}"?`}
            mensaje="Se borra el objetivo con todos sus aportes."
            textoConfirmar="Eliminar"
            destructiva
            cargando={borrar.isPending}
            onConfirmar={() => void eliminar()}
          />
        </div>
      )}

      <PieFijo>
        <Button type="submit" size="lg" className="w-full" disabled={guardando}>
          {guardando && <Loader2 className="animate-spin" />}
          {objetivo ? 'Guardar cambios' : 'Crear objetivo'}
        </Button>
      </PieFijo>
    </form>
  );
}
