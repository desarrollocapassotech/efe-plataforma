import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Check, Loader2, Pencil, Trash2, X } from 'lucide-react';
import type { Note } from '@/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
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

const fechaNota = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : format(d, 'dd/MM/yyyy HH:mm', { locale: es });
};

/** Quita la nota de la posición indicada (en la lista original, sin ordenar). */
export const sinNota = (notas: Note[], indice: number): Note[] =>
  notas.filter((_, i) => i !== indice);

/** Cambia el texto de la nota de la posición indicada, conservando su fecha. */
export const conNotaEditada = (notas: Note[], indice: number, texto: string): Note[] =>
  notas.map((n, i) => (i === indice ? { ...n, text: texto.trim() } : n));

/**
 * Notas internas ya guardadas de un cliente, de la más nueva a la más vieja.
 * Cada una se puede editar o borrar (con confirmación); el cambio se guarda en el momento.
 */
export const NotasGuardadas = ({
  notas,
  onGuardar,
}: {
  notas: Note[];
  onGuardar: (notas: Note[]) => Promise<void>;
}) => {
  const ordenadas = useMemo(
    () =>
      notas
        .map((nota, indice) => ({ nota, indice }))
        .sort((a, b) => new Date(b.nota.date).getTime() - new Date(a.nota.date).getTime()),
    [notas],
  );
  const [editando, setEditando] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [aBorrar, setABorrar] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async (siguientes: Note[]) => {
    setGuardando(true);
    try {
      await onGuardar(siguientes);
      return true;
    } catch {
      return false; // el aviso de error lo muestra quien guarda
    } finally {
      setGuardando(false);
    }
  };

  const guardarEdicion = async () => {
    if (editando === null || !texto.trim()) return;
    if (await guardar(conNotaEditada(notas, editando, texto))) setEditando(null);
  };

  const borrar = async () => {
    if (aBorrar === null) return;
    if (await guardar(sinNota(notas, aBorrar))) setABorrar(null);
  };

  if (ordenadas.length === 0) return null;

  return (
    <>
      <ul className="space-y-2" aria-label="Notas guardadas">
        {ordenadas.map(({ nota, indice }) => (
          <li key={`${nota.date}-${indice}`} className="rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-primary">{fechaNota(nota.date)}</p>
              {editando !== indice && (
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Editar nota"
                    disabled={guardando}
                    onClick={() => {
                      setEditando(indice);
                      setTexto(nota.text);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    aria-label="Borrar nota"
                    disabled={guardando}
                    onClick={() => setABorrar(indice)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
            {editando === indice ? (
              <div className="mt-2 space-y-2">
                <Textarea
                  aria-label="Texto de la nota"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  rows={3}
                  disabled={guardando}
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={guardando}
                    onClick={() => setEditando(null)}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={guardando || !texto.trim()}
                    onClick={guardarEdicion}
                  >
                    {guardando ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4 mr-1" />
                    )}
                    Guardar nota
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-1 whitespace-pre-wrap text-sm">{nota.text}</p>
            )}
          </li>
        ))}
      </ul>

      <AlertDialog open={aBorrar !== null} onOpenChange={(o) => !o && setABorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar esta nota?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borra del cliente y no se puede recuperar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {aBorrar !== null && notas[aBorrar] && (
            <AlertDialogBody>
              <p className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">
                {notas[aBorrar].text}
              </p>
            </AlertDialogBody>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={guardando}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              onClick={borrar}
              disabled={guardando}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {guardando ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-1" />
              )}
              Borrar nota
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
