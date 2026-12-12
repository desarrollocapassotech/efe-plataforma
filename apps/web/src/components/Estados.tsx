import { AlertTriangle, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Estados dentro de una sección (no de pantalla completa): cargando, error y vacío. */

/** Un bloque gris con el brillo de carga. `claro` es para usar sobre el azul de marca. */
export function Esqueleto({ className, claro }: { className?: string; claro?: boolean }) {
  return (
    <span aria-hidden className={cn('efe-esqueleto', claro && 'efe-esqueleto--claro', className)} />
  );
}

/** Ícono redondo + dos líneas + monto: la forma de una fila de las listas. */
function FilaEsqueleto({ ancho }: { ancho?: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Esqueleto className="h-9 w-9 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Esqueleto className={cn('h-3.5', ancho)} />
        <Esqueleto className="h-3 w-1/4" />
      </div>
      <Esqueleto className="h-4 w-16" />
    </div>
  );
}

const ANCHOS = ['w-2/5', 'w-3/5', 'w-1/2', 'w-2/3', 'w-1/3', 'w-3/5'];

/** Lista de filas dentro de una tarjeta. */
export function ListaEsqueleto({ filas = 4 }: { filas?: number }) {
  return (
    <div className="divide-y overflow-hidden rounded-lg border bg-card">
      {Array.from({ length: filas }, (_, i) => (
        <FilaEsqueleto key={i} ancho={ANCHOS[i % ANCHOS.length]} />
      ))}
    </div>
  );
}

/** Bloque azul de marca (el protagonista de Inicio, un objetivo o un resumen). */
export function DestacadoEsqueleto() {
  return (
    <div className="space-y-5 rounded-xl bg-primary px-5 py-5">
      <div className="space-y-2.5">
        <Esqueleto claro className="h-3.5 w-28" />
        <Esqueleto claro className="h-9 w-48 sm:h-11" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Esqueleto claro className="h-14 rounded-lg" />
        <Esqueleto claro className="h-14 rounded-lg" />
      </div>
    </div>
  );
}

/** Tarjetas sueltas (objetivos, tarjetas de crédito). */
function TarjetasEsqueleto({ cantidad }: { cantidad: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="space-y-4 rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <Esqueleto className="h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Esqueleto className={cn('h-4', ANCHOS[i % ANCHOS.length])} />
              <Esqueleto className="h-3 w-1/4" />
            </div>
          </div>
          <Esqueleto className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Grilla de datos chicos (indicadores, categorías). */
function GrillaEsqueleto({ cantidad }: { cantidad: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="space-y-3 rounded-xl border bg-card p-4">
          <Esqueleto className="h-3.5 w-1/3" />
          <Esqueleto className="h-7 w-1/2" />
          <Esqueleto className="h-3 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Campos de un formulario (la carga rápida). */
function FormularioEsqueleto() {
  return (
    <div className="space-y-5">
      <Esqueleto className="h-10 w-full rounded-lg" />
      <Esqueleto className="mx-auto h-12 w-1/2" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2">
          <Esqueleto className="h-3 w-20" />
          <Esqueleto className="h-11 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

type FormaCarga = 'lista' | 'tarjetas' | 'detalle' | 'grilla' | 'iconos' | 'grafico' | 'formulario';

/**
 * Mientras se cargan los datos de una sección: esqueletos con la forma de lo que va a
 * aparecer (no una ruedita). Aparece con un pequeño retraso, así una carga rápida no
 * parpadea.
 */
export function Cargando({
  texto = 'Cargando…',
  forma = 'lista',
  filas,
}: {
  texto?: string;
  forma?: FormaCarga;
  /** Cantidad de filas o tarjetas. */
  filas?: number;
}) {
  return (
    <div className="efe-esqueleto-grupo space-y-5" role="status" aria-live="polite">
      <span className="sr-only">{texto}</span>
      {forma === 'lista' && <ListaEsqueleto filas={filas ?? 4} />}
      {forma === 'tarjetas' && <TarjetasEsqueleto cantidad={filas ?? 2} />}
      {forma === 'detalle' && (
        <>
          <DestacadoEsqueleto />
          <ListaEsqueleto filas={filas ?? 3} />
        </>
      )}
      {forma === 'grilla' && <GrillaEsqueleto cantidad={filas ?? 6} />}
      {forma === 'iconos' && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {Array.from({ length: filas ?? 9 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-2 px-1 py-3">
              <Esqueleto className="h-12 w-12 rounded-full" />
              <Esqueleto className="h-3 w-14" />
            </div>
          ))}
        </div>
      )}
      {forma === 'grafico' && <Esqueleto className="h-48 w-full rounded-xl" />}
      {forma === 'formulario' && <FormularioEsqueleto />}
    </div>
  );
}

/**
 * Contenido que acaba de cargar: entra con un fundido corto y sus bloques en cascada.
 * Mantiene el espaciado de `Pagina`.
 */
export function Aparecer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('efe-escalonado space-y-5 lg:space-y-6', className)}>{children}</div>;
}

export function ErrorCarga({
  mensaje,
  onReintentar,
}: {
  mensaje?: string;
  onReintentar: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border px-6 py-10 text-center">
      <AlertTriangle className="h-7 w-7 text-warning" />
      <p className="text-sm text-muted-foreground">
        {mensaje ?? 'No pudimos cargar esta información.'}
      </p>
      <Button variant="outline" onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  );
}

interface VacioProps {
  icono: LucideIcon;
  titulo: string;
  texto?: string;
  accion?: ReactNode;
}

export function Vacio({ icono: Icono, titulo, texto, accion }: VacioProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
      <Icono className="h-8 w-8 text-muted-foreground" />
      <div className="space-y-1">
        <p className="font-medium">{titulo}</p>
        {texto && <p className="text-sm text-muted-foreground">{texto}</p>}
      </div>
      {accion}
    </div>
  );
}
