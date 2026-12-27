import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { EstadoPreciosAutomaticos } from '@efe/shared/schemas';
import { ETIQUETAS_ORIGEN_ACTUALIZACION } from '@efe/shared/schemas';
import { describirCuando } from '@efe/shared/renta-fija';
import { Ayuda } from '@/components/Ayuda';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { AYUDA_CAMPO } from '@/lib/ayudas';
import { CLAVE_ONS, CLAVE_PRECIOS_AUTOMATICOS, onsApi } from '@/lib/obligaciones';

const cuantas = (n: number) => (n === 1 ? '1 ON' : `${n} ONs`);

/** Última actualización en una línea: "hoy a las 14:20 · Automática · 105 ONs". */
export function lineaUltimaActualizacion(e: EstadoPreciosAutomaticos, ahora = new Date()): string {
  const u = e.ultimaActualizacion;
  if (!u) return 'Todavía no se cargaron precios.';
  return `${describirCuando(u.en, ahora)} · ${ETIQUETAS_ORIGEN_ACTUALIZACION[u.origen]} · ${cuantas(u.actualizadas)}`;
}

/** El último intento automático falló o no trajo precios, y es posterior a la última buena. */
export function avisoUltimoIntento(e: EstadoPreciosAutomaticos, ahora = new Date()): string | null {
  const i = e.ultimoIntento;
  if (!i || i.estado === 'OK') return null;
  if (e.ultimaActualizacion && e.ultimaActualizacion.en >= i.en) return null;
  const cuando = describirCuando(i.en, ahora);
  if (i.estado === 'SIN_DATOS') return `La fuente no trajo precios de nuestras ONs ${cuando}.`;
  return `Falló la actualización automática ${cuando}: ${i.error ?? 'sin detalle'}.`;
}

/**
 * Interruptor de la actualización automática de precios, con la última actualización y un
 * botón para traer los precios de la fuente en el momento.
 */
export function PreciosAutomaticosCard() {
  const qc = useQueryClient();
  const estado = useQuery({ queryKey: CLAVE_PRECIOS_AUTOMATICOS, queryFn: onsApi.estadoPrecios });
  const guardar = (e: EstadoPreciosAutomaticos) => qc.setQueryData(CLAVE_PRECIOS_AUTOMATICOS, e);

  const configurar = useMutation({
    mutationFn: (activo: boolean) => onsApi.configurarPrecios({ activo }),
    onSuccess: (e) => {
      guardar(e);
      toast.success(
        e.activo ? 'Actualización automática prendida' : 'Actualización automática apagada',
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const ahora = useMutation({
    mutationFn: onsApi.actualizarPreciosAhora,
    onSuccess: (e) => {
      guardar(e);
      void qc.invalidateQueries({ queryKey: CLAVE_ONS });
      const aviso = avisoUltimoIntento(e);
      if (aviso) toast.error(aviso);
      else toast.success('Precios actualizados');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const e = estado.data;
  const aviso = e ? avisoUltimoIntento(e) : null;

  return (
    <Card>
      <CardContent className="space-y-3 pt-4 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="precios-automaticos"
              checked={e?.activo ?? false}
              disabled={!e || !e.fuenteConfigurada || configurar.isPending}
              onCheckedChange={(v) => configurar.mutate(v)}
            />
            <Label htmlFor="precios-automaticos" className="font-medium">
              Actualizar precios solos cada {e?.intervaloMinutos ?? 20} min
            </Label>
            <Ayuda etiqueta="Cómo funciona la actualización automática">
              {AYUDA_CAMPO.onPreciosAutomaticos}
            </Ayuda>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!e?.fuenteConfigurada || ahora.isPending}
            onClick={() => ahora.mutate()}
          >
            <RefreshCw className={`h-4 w-4 ${ahora.isPending ? 'animate-spin' : ''}`} />
            Actualizar ahora
          </Button>
        </div>

        {estado.isError ? (
          <p className="text-sm text-destructive">No se pudo leer el estado de los precios.</p>
        ) : e ? (
          <div className="space-y-1 text-sm">
            <p>
              <span className="text-muted-foreground">Última actualización: </span>
              {lineaUltimaActualizacion(e)}
            </p>
            {e.fuenteConfigurada ? (
              <p className="text-muted-foreground">
                Fuente: {e.fuente}. Mercado de {e.apertura} a {e.cierre}, días hábiles.
              </p>
            ) : (
              <p className="text-muted-foreground">
                Todavía no hay una fuente automática conectada. Mientras tanto, usá Pegar precios.
              </p>
            )}
            {aviso && <p className="text-destructive">{aviso}</p>}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        )}
      </CardContent>
    </Card>
  );
}
