import { AlertTriangle, ArrowLeft, type LucideIcon } from 'lucide-react';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { Ayuda } from './Ayuda';
import { LogoEfe } from './LogoEfe';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Duración del ciclo del logo animado (index.css e index.html). */
const CICLO_MS = 2400;

/**
 * Pantalla completa de carga: el logo de EFE animado sobre el azul de marca. Es la misma
 * que muestra index.html antes de que cargue el JavaScript; el desfase hace que la
 * animación siga donde iba en lugar de arrancar de nuevo al pasar de una a otra.
 */
export function PantallaCarga() {
  // Se calcula una vez al montar (performance.now() cuenta desde que se abrió la página).
  const [desfase] = useState(() => `-${Math.round(performance.now() % CICLO_MS)}ms`);
  return (
    <div
      className="pantalla-carga"
      role="status"
      style={{ '--logo-desfase': desfase } as CSSProperties}
    >
      <LogoEfe fondo="oscuro" animado className="pantalla-carga__logo" />
      <span className="pantalla-carga__nombre">EFE CAPITAL</span>
      <span className="pantalla-carga__barra" aria-hidden />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}

interface PantallaErrorProps {
  titulo: string;
  mensaje: string;
  acciones?: ReactNode;
}

export function PantallaError({ titulo, mensaje, acciones }: PantallaErrorProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <AlertTriangle className="h-8 w-8 text-warning" />
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">{titulo}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{mensaje}</p>
      </div>
      {acciones && <div className="flex gap-2">{acciones}</div>}
    </div>
  );
}

interface PaginaProps {
  titulo: string;
  /** Ruta a la que vuelve la flecha (subpáginas, ej. "Más" → "Cuentas"). */
  volverA?: string;
  /** Acción secundaria a la derecha del título. */
  accion?: ReactNode;
  /** Marca "EC EFE CAPITAL" a la derecha del título en el celular (solo Inicio). */
  marca?: boolean;
  /** Explicación de la pantalla detrás de un "?" junto al título, en vez de texto fijo. */
  ayuda?: { titulo: string; texto: ReactNode };
  /** "amplio" deja la página más ancha en la compu, para una tabla (ej. el listado de ONs). */
  ancho?: 'normal' | 'amplio';
  children?: ReactNode;
}

/**
 * Encabezado + contenido de una página privada. En el celular el título queda fijo arriba
 * (con la flecha de volver y la acción a mano), como la barra de una app.
 */
export function Pagina({
  titulo,
  volverA,
  accion,
  marca,
  ayuda,
  ancho = 'normal',
  children,
}: PaginaProps) {
  const raiz = useRef<HTMLDivElement>(null);
  const encabezado = useRef<HTMLDivElement>(null);
  // Alto del título fijo (solo en el celular), para que una BarraFija quede justo debajo.
  useEffect(() => {
    const r = raiz.current;
    const e = encabezado.current;
    if (!r || !e || typeof ResizeObserver === 'undefined') return;
    const medir = () => {
      const fijo = getComputedStyle(e).position === 'sticky';
      r.style.setProperty('--alto-encabezado', `${fijo ? e.offsetHeight : 0}px`);
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(e);
    window.addEventListener('resize', medir);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);
  return (
    <div
      ref={raiz}
      className={cn(
        'mx-auto w-full max-w-3xl space-y-5 px-4 pb-6 lg:space-y-6 lg:px-8 lg:py-8',
        ancho === 'amplio' && 'lg:max-w-6xl',
      )}
    >
      <div
        ref={encabezado}
        className="sticky top-0 z-20 -mx-4 bg-background px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] lg:static lg:mx-0 lg:p-0"
      >
        <div className="flex min-h-11 items-center gap-2 lg:min-h-0">
          {volverA && (
            <Link
              to={volverA}
              className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Volver"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          )}
          <h1 className="line-clamp-2 min-w-0 flex-1 break-words text-xl font-semibold leading-tight lg:text-2xl">
            {titulo}
          </h1>
          {/* Marca sutil en el celular, solo en Inicio y en la misma línea que el saludo (en
              desktop el logo está en la barra lateral). */}
          {marca && (
            <div
              className="flex shrink-0 items-center gap-1.5 text-muted-foreground opacity-70 lg:hidden"
              aria-hidden
            >
              <LogoEfe className="h-3 w-auto" />
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.2em]">
                EFE Capital
              </span>
            </div>
          )}
          {ayuda && (
            <Ayuda titulo={ayuda.titulo} tamano="grande" className={accion ? undefined : '-mr-2'}>
              {ayuda.texto}
            </Ayuda>
          )}
          {accion}
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * Buscador y filtros de una lista: quedan fijos arriba al bajar, debajo del título de la
 * pantalla en el celular y arriba de todo en la compu. Va dentro de una Pagina.
 */
export function BarraFija({ children, className }: { children: ReactNode; className?: string }) {
  const barra = useRef<HTMLDivElement>(null);
  // Su alto, para que un encabezado de tabla fijo quede justo debajo (--alto-barra en el padre).
  useEffect(() => {
    const b = barra.current;
    const padre = b?.parentElement;
    if (!b || !padre || typeof ResizeObserver === 'undefined') return;
    const medir = () => padre.style.setProperty('--alto-barra', `${b.offsetHeight}px`);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(b);
    return () => obs.disconnect();
  }, []);
  return (
    <div
      ref={barra}
      className={cn(
        'sticky z-10 -mx-4 space-y-2 bg-background/95 px-4 py-2 backdrop-blur lg:-mx-8 lg:px-8',
        className,
      )}
      style={{ top: 'var(--alto-encabezado, 0px)' }}
    >
      {children}
    </div>
  );
}

interface EnConstruccionProps {
  icono: LucideIcon;
  texto: string;
}

/** Contenido provisorio de las secciones que llegan en pasos siguientes del plan. */
export function EnConstruccion({ icono: Icono, texto }: EnConstruccionProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <Icono className="h-8 w-8 text-muted-foreground" />
      <p className="max-w-xs text-sm text-muted-foreground">{texto}</p>
    </div>
  );
}

export function BotonReintentar({ onClick }: { onClick: () => void }) {
  return <Button onClick={onClick}>Reintentar</Button>;
}
