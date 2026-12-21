import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Client } from '@/types';
import { useDataStore } from '@/stores/dataStore';
import { impactoEliminacion } from '@/lib/clientes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const PALABRA = 'ELIMINAR';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Confirmación de la eliminación definitiva de un cliente (se abre desde su edición).
 * Detalla qué se borra, avisa que no se puede deshacer y pide escribir ELIMINAR.
 */
export const EliminarClienteDialog = ({
  client,
  open,
  onOpenChange,
  onEliminado,
}: {
  client: Client;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEliminado: () => void;
}) => {
  const { eliminarCliente, messages, documents } = useDataStore();
  const [texto, setTexto] = useState('');
  const [eliminando, setEliminando] = useState(false);

  const nombre = `${client.firstName} ${client.lastName}`.trim();
  const impacto = impactoEliminacion(client.id, messages, documents);
  const confirmado = texto.trim().toUpperCase() === PALABRA;

  const cambiarApertura = (abierto: boolean) => {
    if (eliminando) return;
    if (!abierto) setTexto('');
    onOpenChange(abierto);
  };

  const eliminar = async () => {
    if (!confirmado) return;
    setEliminando(true);
    try {
      await eliminarCliente(client.id);
      toast.success(`${nombre} fue eliminado`, {
        description: 'Se borraron el cliente y todo lo relacionado.',
      });
      setTexto('');
      onOpenChange(false);
      onEliminado();
    } catch (error) {
      console.error('No se pudo eliminar el cliente', error);
      toast.error('No se pudo eliminar el cliente', {
        description: 'El cliente sigue existiendo. Probá de nuevo en un rato.',
      });
    } finally {
      setEliminando(false);
    }
  };

  const items = [
    'Sus datos personales, fiscales y notas internas',
    client.suscripcion ? 'Su suscripción (deja de facturarse)' : null,
    impacto.mensajes > 0 ? `Sus mensajes (${impacto.mensajes})` : null,
    impacto.documentosQueSeBorran > 0
      ? `${plural(impacto.documentosQueSeBorran, 'documento compartido solo con este cliente', 'documentos compartidos solo con este cliente')}, con su archivo`
      : null,
    impacto.documentosCompartidos > 0
      ? `Su acceso a ${plural(impacto.documentosCompartidos, 'documento compartido', 'documentos compartidos')} con otros clientes (el documento queda para los demás)`
      : null,
  ].filter((i): i is string => Boolean(i));

  return (
    <AlertDialog open={open} onOpenChange={cambiarApertura}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar a {nombre} definitivamente?</AlertDialogTitle>
          <AlertDialogDescription>
            Se va a eliminar todo lo relacionado con este cliente. No se puede volver atrás.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogBody className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <p className="eyebrow">Se borra</p>
            <ul className="list-disc space-y-1 pl-5">
              {items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </div>

          <p className="border-l-2 border-gold bg-gold/10 p-3">
            Las facturas ya emitidas no se borran: son comprobantes fiscales y quedan en Faktia y
            ARCA. Si solo querés que deje de aparecer, usá <strong>Deshabilitar</strong> en
            Clientes.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="confirmar-eliminar">
              Para confirmar, escribí <strong>{PALABRA}</strong>
            </Label>
            <Input
              id="confirmar-eliminar"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              disabled={eliminando}
            />
          </div>
        </AlertDialogBody>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
          <Button
            type="button"
            onClick={eliminar}
            disabled={!confirmado || eliminando}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {eliminando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Eliminar definitivamente
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
