import { esCero } from '@efe/shared/dinero';
import { hoy as hoyAR } from '@efe/shared/fechas';
import type { ResumenTarjeta, SaldoResumen } from '@efe/shared/schemas';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Panel } from '@/components/ui/panel';
import { ErrorFormulario, SelectorFecha } from '@/features/movimientos/components/Selectores';
import { nombrePeriodo } from '@/lib/fechas-ui';
import { useCrearPago } from '../hooks';

interface PagoPanelProps {
  abierto: boolean;
  onCerrar: () => void;
  resumen: ResumenTarjeta;
  saldo: SaldoResumen | null;
}

/**
 * Registrar el pago de un resumen: cuánto (por defecto, lo que falta) y cuándo. Sin elegir
 * cuenta: sale de la cuenta única de esa moneda (la API la resuelve; en dólares la crea).
 */
export function PagoPanel({ abierto, onCerrar, resumen, saldo }: PagoPanelProps) {
  return (
    <Panel
      abierto={abierto}
      onAbiertoChange={(a) => !a && onCerrar()}
      titulo="Registrar pago"
      descripcion={`Resumen de ${nombrePeriodo(resumen.periodo).toLowerCase()}${
        saldo?.moneda === 'USD' ? ' (dólares)' : ''
      }`}
    >
      {abierto && saldo && <Formulario resumen={resumen} saldo={saldo} onListo={onCerrar} />}
    </Panel>
  );
}

function Formulario({
  resumen,
  saldo,
  onListo,
}: {
  resumen: ResumenTarjeta;
  saldo: SaldoResumen;
  onListo: () => void;
}) {
  const [monto, setMonto] = useState(esCero(saldo.pendiente) ? '' : saldo.pendiente);
  const [fecha, setFecha] = useState(hoyAR());
  const [error, setError] = useState<string | null>(null);
  const crear = useCrearPago();

  const guardar = async () => {
    setError(null);
    if (!monto || esCero(monto)) return setError('Poné cuánto pagaste.');
    try {
      await crear.mutateAsync({
        tarjetaId: resumen.tarjeta.id,
        periodo: resumen.periodo,
        monto,
        moneda: saldo.moneda,
        fecha,
      });
      toast.success('Pago registrado');
      onListo();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="pago-monto">¿Cuánto pagaste?</Label>
        <MoneyInput
          id="pago-monto"
          value={monto}
          onChange={setMonto}
          moneda={saldo.moneda}
          tamano="grande"
        />
      </div>
      <section className="space-y-2">
        <h3 className="text-sm font-medium">¿Cuándo?</h3>
        <SelectorFecha valor={fecha} onChange={setFecha} />
      </section>
      <p className="text-xs text-muted-foreground">
        El pago no se cuenta como gasto: los gastos ya son las compras.
      </p>
      <ErrorFormulario mensaje={error} />
      <Button type="submit" size="lg" className="w-full" disabled={crear.isPending}>
        {crear.isPending && <Loader2 className="animate-spin" />}
        Registrar pago
      </Button>
    </form>
  );
}
