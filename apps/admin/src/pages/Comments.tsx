import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, RotateCcw, Search } from 'lucide-react';
import type { ComentarioAdmin } from '@efe/shared/schemas';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  EstadoListado,
  fechaHora,
  FiltrosAplicados,
  type FiltroAplicado,
} from '@/components/plataforma/comunes';
import { apiEfe, query } from '@/lib/api-efe';

type Estado = 'todos' | 'noLeidos';
const NOMBRE_ESTADO: Record<Estado, string> = { todos: 'Todos', noLeidos: 'Sin leer' };

const EstadoBadge = ({ leido }: { leido: boolean }) => (
  <Badge
    variant="outline"
    className={
      leido
        ? 'w-24 justify-center border-border bg-muted text-muted-foreground'
        : 'w-24 justify-center border-gold/40 bg-gold/10 text-foreground'
    }
  >
    {leido ? 'Leído' : 'Sin leer'}
  </Badge>
);

/** Dudas y sugerencias que dejan los usuarios desde la web ("Dejar un comentario"). */
export const Comments = () => {
  const qc = useQueryClient();
  const [borrador, setBorrador] = useState<Estado>('todos');
  const [aplicado, setAplicado] = useState<Estado>('todos');

  const comentarios = useQuery({
    queryKey: ['admin', 'comentarios', aplicado],
    queryFn: () =>
      apiEfe<ComentarioAdmin[]>(
        `/admin/comentarios${query({ soloNoLeidos: aplicado === 'noLeidos' ? 'true' : undefined })}`,
      ),
  });

  const marcar = useMutation({
    mutationFn: ({ id, leido }: { id: string; leido: boolean }) =>
      apiEfe<void>(`/admin/comentarios/${id}`, { method: 'PATCH', body: { leido } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'comentarios'] }),
  });

  const filtros = [
    aplicado !== 'todos' && { key: 'estado', label: 'Estado', value: NOMBRE_ESTADO[aplicado] },
  ].filter(Boolean) as FiltroAplicado[];
  const lista = comentarios.data ?? [];

  return (
    <div className="flex-1 space-y-4 p-3 sm:space-y-6 sm:p-6">
      <PageHeader
        breadcrumbs={[{ label: 'Plataforma', to: '/platform' }, { label: 'Comentarios' }]}
        title="Comentarios"
        description="Dudas y sugerencias que dejan los usuarios desde la app."
      />

      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAplicado(borrador);
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="com-estado" className="eyebrow">
                Estado
              </Label>
              <Select value={borrador} onValueChange={(v) => setBorrador(v as Estado)}>
                <SelectTrigger id="com-estado" className="text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="noLeidos">Sin leer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full sm:w-auto">
              <Search className="h-4 w-4" />
              Buscar
            </Button>
          </form>
          <FiltrosAplicados
            filtros={filtros}
            onQuitar={() => {
              setAplicado('todos');
              setBorrador('todos');
            }}
            onLimpiar={() => {
              setAplicado('todos');
              setBorrador('todos');
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Comentarios ({lista.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <EstadoListado
            cargando={comentarios.isPending}
            error={comentarios.error}
            vacio={lista.length === 0}
            textoVacio={
              aplicado === 'noLeidos' ? 'No hay comentarios sin leer' : 'Todavía no hay comentarios'
            }
            onReintentar={() => void comentarios.refetch()}
          >
            <div className="divide-y divide-border border border-border">
              {lista.map((c) => {
                const leido = c.leidoEn !== null;
                return (
                  <article key={c.id} className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 text-sm">
                        <span className="font-medium">{c.usuario.nombre ?? c.usuario.email}</span>
                        {c.usuario.nombre && (
                          <span className="ml-2 text-muted-foreground">{c.usuario.email}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {fechaHora(c.creadoEn)}
                        </span>
                        <EstadoBadge leido={leido} />
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{c.texto}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {c.pantalla ? `Desde ${c.pantalla}` : ''}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={marcar.isPending}
                        onClick={() => marcar.mutate({ id: c.id, leido: !leido })}
                        title={leido ? 'Marcar sin leer' : 'Marcar como leído'}
                        aria-label={leido ? 'Marcar sin leer' : 'Marcar como leído'}
                      >
                        {leido ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </EstadoListado>
        </CardContent>
      </Card>
    </div>
  );
};
