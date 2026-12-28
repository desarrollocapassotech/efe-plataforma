import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { EstadoPreciosAutomaticos } from '@efe/shared/schemas';
import { ETIQUETAS_ORIGEN_ACTUALIZACION } from '@efe/shared/schemas';
import { describirCuando } from '@efe/shared/renta-fija';
import { Ayuda } from '@/components/Ayuda';
import { Button } from '@/components/ui/button';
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
 * Una línea: interruptor de la actualización automática, cuándo fue la última y un botón
 * para traer los precios ya. La explicación y la fuente van en el "?".
 */
export function PreciosAutomaticosBarra() {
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
  const cuando = e?.ultimaActualizacion
    ? `Precios de ${describirCuando(e.ultimaActualizacion.en)}`
    : 'Sin precios todavía';
  const ayuda = [
    AYUDA_CAMPO.onPreciosAutomaticos,
    e ? `Última actualización: ${lineaUltimaActualizacion(e)}.` : null,
    e?.fuenteConfigurada
      ? `Fuente: ${e.fuente}. Mercado de ${e.apertura} a ${e.cierre}, días hábiles.`
      : 'Todavía no hay una fuente automática conectada. Mientras tanto, usá Pegar precios.',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <Switch
        id="precios-automaticos"
        checked={e?.activo ?? false}
        disabled={!e || !e.fuenteConfigurada || configurar.isPending}
        onCheckedChange={(v) => configurar.mutate(v)}
      />
      <Label htmlFor="precios-automaticos" className="font-medium">
        Precios solos cada {e?.intervaloMinutos ?? 20} min
      </Label>
      <Ayuda etiqueta="Cómo funciona la actualización automática">{ayuda}</Ayuda>
      <span className={estado.isError || aviso ? 'text-destructive' : 'text-muted-foreground'}>
        {estado.isError
          ? 'No se pudo leer el estado'
          : aviso
            ? 'Falló la última actualización'
            : e
              ? cuando
              : 'Cargando…'}
      </span>
      {aviso && <Ayuda etiqueta="Qué falló">{aviso}</Ayuda>}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title="Actualizar ahora"
        aria-label="Actualizar precios ahora"
        disabled={!e?.fuenteConfigurada || ahora.isPending}
        onClick={() => ahora.mutate()}
      >
        <RefreshCw className={`h-4 w-4 ${ahora.isPending ? 'animate-spin' : ''}`} />
      </Button>
    </div>
  );
}
