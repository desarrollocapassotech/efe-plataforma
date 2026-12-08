import { esCero } from '@efe/shared/dinero';
import { periodoDe } from '@efe/shared/fechas';
import { hoy as hoyAR } from '@efe/shared/fechas';
import type { Objetivo } from '@efe/shared/schemas';
import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { MoneyInput } from '@/components/MoneyInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Panel } from '@/components/ui/panel';
import {
  ErrorFormulario,
  Segmentado,
  SelectorFecha,
} from '@/features/movimientos/components/Selectores';
import { montoLegible } from '@/lib/formato';
import { nombrePeriodo } from '@/lib/fechas-ui';
import { useAporteSugerido, useCrearAporte } from '../hooks';

/** Sumar plata a un objetivo (o sacar: retiro). */
export function AportePanel({
  abierto,
  onCerrar,
  objetivo,
}: {
  abierto: boolean;
  onCerrar: () => void;
  objetivo: Objetivo;
}) {
  return (
    <Panel
      abierto={abierto}
      onAbiertoChange={(a) => !a && onCerrar()}
      titulo="Aportar"
      descripcion={objetivo.nombre}
    >
      {abierto && <Formulario objetivo={objetivo} onListo={onCerrar} />}
    </Panel>
  );
}

function Formulario({ objetivo, onListo }: { objetivo: Objetivo; onListo: () => void }) {
  const [tipo, setTipo] = useState<'APORTE' | 'RETIRO'>('APORTE');
  const [fecha, setFecha] = useState(hoyAR());
  // Hasta que la persona escribe, el monto es el sugerido: el porcentaje de los ingresos del
  // mes (si el objetivo tiene), lo que hace falta por mes para llegar a la fecha o el monto
  // fijo por mes que eligió.
  const sugerido = useAporteSugerido(objetivo, fecha);
  const [escrito, setEscrito] = useState<string | null>(null);
  const monto =
    escrito ??
    (tipo === 'APORTE'
      ? (sugerido?.monto ?? objetivo.avance.aporteMensualSugerido ?? objetivo.aporteMensualPlaneado)
      : null) ??
    '';
  const setMonto = setEscrito;
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);
  const crear = useCrearAporte();

  const guardar = async () => {
    setError(null);
    if (!monto || esCero(monto)) return setError('Falta ingresar monto');
    try {
      await crear.mutateAsync({
        id: objetivo.id,
        datos: { monto: tipo === 'RETIRO' ? `-${monto}` : monto, fecha, nota: nota.trim() || null },
      });
      toast.success(tipo === 'RETIRO' ? 'Retiro registrado' : '¡Un pasito más! Aporte guardado');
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
      <Segmentado
        etiqueta="Tipo"
        opciones={[
          { valor: 'APORTE', nombre: 'Aportar' },
          { valor: 'RETIRO', nombre: 'Retirar' },
        ]}
        valor={tipo}
        onChange={setTipo}
      />
      <div className="space-y-2">
        <Label htmlFor="aporte-monto" className="sr-only">
          Monto
        </Label>
        <MoneyInput
          id="aporte-monto"
          value={monto}
          onChange={setMonto}
          moneda={objetivo.moneda}
          tamano="grande"
          autoFocus
        />
      </div>
      {tipo === 'APORTE' && sugerido && (
        <button
          type="button"
          onClick={() => setEscrito(sugerido.monto)}
          className="flex w-full items-start gap-2 rounded-lg bg-gold/10 px-3 py-2.5 text-left text-sm transition hover:bg-gold/20"
        >
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
          <span>
            Te toca <strong>{montoLegible(sugerido.monto, objetivo.moneda)}</strong>: el{' '}
            {Number(sugerido.porcentaje).toLocaleString('es-AR')} % de tus ingresos de{' '}
            {nombrePeriodo(periodoDe(fecha)).toLowerCase()}.
          </span>
        </button>
      )}
      <section className="space-y-2">
        <h3 className="text-sm font-medium">¿Cuándo?</h3>
        <SelectorFecha valor={fecha} onChange={setFecha} />
      </section>
      <div className="space-y-2">
        <Label htmlFor="aporte-nota">Nota (opcional)</Label>
        <Input
          id="aporte-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej. Aguinaldo"
          maxLength={200}
        />
      </div>
      <ErrorFormulario mensaje={error} />
      <Button type="submit" size="lg" className="w-full" disabled={crear.isPending}>
        {crear.isPending && <Loader2 className="animate-spin" />}
        Guardar
      </Button>
    </form>
  );
}
