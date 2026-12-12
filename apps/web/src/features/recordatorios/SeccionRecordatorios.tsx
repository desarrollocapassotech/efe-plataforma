import type { Me } from '@efe/shared/schemas';
import { Bell, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useActualizarMe } from '@/features/perfil/hooks';
import { pushConfigurado } from '@/lib/push';
import { useRecordatoriosPush } from './useRecordatoriosPush';

type ClaveRecordatorio = 'recordatorioGastos' | 'recordatorioIngresos' | 'recordatorioObjetivos';

const OPCIONES: { clave: ClaveRecordatorio; titulo: string; detalle: string }[] = [
  {
    clave: 'recordatorioGastos',
    titulo: 'Gastos del día',
    detalle: 'A las 21, si ese día no cargaste ningún gasto',
  },
  {
    clave: 'recordatorioIngresos',
    titulo: 'Ingresos del mes',
    detalle: 'El día 5, si todavía no cargaste ingresos',
  },
  {
    clave: 'recordatorioObjetivos',
    titulo: 'Objetivos',
    detalle: 'Al día siguiente de cargar los ingresos, si tenés objetivos en marcha',
  },
];

/** Perfil → Recordatorios: el permiso en este dispositivo y qué avisos recibir (en la cuenta). */
export function SeccionRecordatorios({ me }: { me: Me }) {
  const { estado, activando, activar } = useRecordatoriosPush();
  const actualizar = useActualizarMe();
  if (!pushConfigurado()) return null;

  const cambiar = async (clave: ClaveRecordatorio, valor: boolean) => {
    try {
      await actualizar.mutateAsync({ [clave]: valor });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <section className="space-y-3 rounded-xl border bg-card px-5 py-4">
      <div className="flex items-center gap-3">
        <Bell className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <h2 className="flex-1 font-semibold">Recordatorios</h2>
      </div>

      <EstadoDispositivo estado={estado} activando={activando} onActivar={() => void activar()} />

      <ul className="divide-y">
        {OPCIONES.map((o) => (
          <li key={o.clave}>
            <label className="flex cursor-pointer items-center gap-3 py-3">
              <span className="flex-1">
                <span className="block font-medium">{o.titulo}</span>
                <span className="block text-sm text-muted-foreground">{o.detalle}</span>
              </span>
              <input
                type="checkbox"
                // Una copia vieja de /me (guardada antes de esta versión) no trae el campo: default true.
                checked={me[o.clave] !== false}
                disabled={actualizar.isPending}
                onChange={(e) => void cambiar(o.clave, e.target.checked)}
                className="h-5 w-5 accent-primary"
              />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EstadoDispositivo({
  estado,
  activando,
  onActivar,
}: {
  estado: ReturnType<typeof useRecordatoriosPush>['estado'];
  activando: boolean;
  onActivar: () => void;
}) {
  switch (estado) {
    case 'activo':
      return <p className="text-sm text-muted-foreground">Activados en este dispositivo.</p>;
    case 'pendiente':
      return (
        <Button variant="outline" className="w-full" disabled={activando} onClick={onActivar}>
          {activando && <Loader2 className="animate-spin" />}
          Activar en este dispositivo
        </Button>
      );
    case 'bloqueado':
      return (
        <p className="text-sm text-muted-foreground">
          Las notificaciones están bloqueadas para EFE Capital. Las podés habilitar desde la
          configuración del navegador.
        </p>
      );
    case 'instalar-iphone':
      return (
        <p className="text-sm text-muted-foreground">
          En iPhone, primero agregá EFE Capital a la pantalla de inicio (Compartir → Agregar a
          inicio) y abrila desde ahí.
        </p>
      );
    default:
      return (
        <p className="text-sm text-muted-foreground">
          Este navegador no permite notificaciones.
        </p>
      );
  }
}
