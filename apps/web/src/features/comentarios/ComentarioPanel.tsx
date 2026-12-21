import type { ComentarioCreado, CrearComentario } from '@efe/shared/schemas';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Send } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Panel, PieFijo } from '@/components/ui/panel';
import { ErrorFormulario } from '@/features/movimientos/components/Selectores';
import { api } from '@/lib/api';

const enviarComentario = (datos: CrearComentario) =>
  api<ComentarioCreado>('/comentarios', { method: 'POST', body: datos });

/**
 * "Dejar un comentario": dudas y sugerencias. Se guardan en la base y el equipo de EFE las
 * lee en el admin (Comentarios).
 */
export function ComentarioPanel({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  return (
    <Panel abierto={abierto} onAbiertoChange={(a) => !a && onCerrar()} titulo="Dejar un comentario">
      {abierto && <Formulario onListo={onCerrar} />}
    </Panel>
  );
}

function Formulario({ onListo }: { onListo: () => void }) {
  const { pathname } = useLocation();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const enviar = useMutation({ mutationFn: enviarComentario });

  const guardar = async () => {
    setError(null);
    if (!texto.trim()) return setError('Falta escribir el comentario');
    try {
      await enviar.mutateAsync({ texto: texto.trim(), pantalla: pathname });
      toast.success('¡Gracias! Recibimos tu comentario');
      onListo();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      <div className="space-y-1">
        <p className="text-base font-medium">
          ¿Tenés alguna duda o sugerencia?{' '}
          <span role="img" aria-label="pensando">
            🤔
          </span>
        </p>
        <p className="text-sm text-muted-foreground">¡Dejanos un comentario!</p>
      </div>
      <label htmlFor="comentario-texto" className="sr-only">
        Comentario
      </label>
      <textarea
        id="comentario-texto"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={5}
        maxLength={2000}
        autoFocus
        placeholder="Escribí acá…"
        className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
      />
      <ErrorFormulario mensaje={error} />
      <PieFijo>
        <Button type="submit" size="lg" className="w-full" disabled={enviar.isPending}>
          {enviar.isPending ? <Loader2 className="animate-spin" /> : <Send />}
          Enviar comentario
        </Button>
      </PieFijo>
    </form>
  );
}
