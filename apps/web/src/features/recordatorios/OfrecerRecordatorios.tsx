import { BellRing, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Ayuda } from '@/components/Ayuda';
import { Button } from '@/components/ui/button';
import { descartarOfrecimiento, ofrecimientoDescartado } from '@/lib/push';
import { useRecordatoriosPush } from './useRecordatoriosPush';

/**
 * En Inicio: ofrece activar los recordatorios. El permiso del navegador se pide solo al tocar
 * "Activar"; "Ahora no" lo esconde en este dispositivo (queda en Perfil).
 */
export function OfrecerRecordatorios() {
  const { estado, activando, activar } = useRecordatoriosPush();
  const [oculto, setOculto] = useState(ofrecimientoDescartado);
  if (oculto || estado !== 'pendiente') return null;

  return (
    <section aria-label="Recordatorios" className="flex gap-3 rounded-xl border bg-card px-5 py-4">
      <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
      <div className="flex-1 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">¿Te avisamos?</h2>
          <Ayuda titulo="Recordatorios">
            <p>
              Un recordatorio a la noche si no cargaste gastos, y a principio de mes para tus
              ingresos y objetivos.
            </p>
          </Ayuda>
        </div>
        <div className="flex gap-2">
          <Button size="sm" disabled={activando} onClick={() => void activar()}>
            {activando && <Loader2 className="animate-spin" />}
            Activar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              descartarOfrecimiento();
              setOculto(true);
            }}
          >
            Ahora no
          </Button>
        </div>
      </div>
    </section>
  );
}
