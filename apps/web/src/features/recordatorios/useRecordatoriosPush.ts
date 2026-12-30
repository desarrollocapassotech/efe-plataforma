import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { activarPush, EVENTO_PUSH, estadoPush, type EstadoPush } from '@/lib/push';

/** Estado del permiso en este dispositivo y la acción de activarlo (con su aviso). */
export function useRecordatoriosPush() {
  const [estado, setEstado] = useState<EstadoPush>(estadoPush);
  const [activando, setActivando] = useState(false);

  // El registro también se hace solo al abrir la app (sincronizarPush): se refleja acá.
  useEffect(() => {
    const actualizar = () => setEstado(estadoPush());
    window.addEventListener(EVENTO_PUSH, actualizar);
    return () => window.removeEventListener(EVENTO_PUSH, actualizar);
  }, []);

  const activar = async (): Promise<EstadoPush> => {
    setActivando(true);
    try {
      const final = await activarPush();
      setEstado(final);
      if (final === 'activo') toast.success('Listo, te vamos a avisar');
      return final;
    } catch (e) {
      toast.error((e as Error).message);
      return estadoPush();
    } finally {
      setActivando(false);
    }
  };

  return { estado, activando, activar };
}
