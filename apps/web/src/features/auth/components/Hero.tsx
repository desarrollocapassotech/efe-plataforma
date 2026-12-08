import { useEffect, useState } from 'react';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/utils';
import { NovedadesDesktop, NovedadesMovil } from './Novedades';

const FRASES = ['sabé cuánto te queda.', 'seguí tus cuotas.', 'llegá a tus metas.'];

const reducirMovimiento = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Parte de arriba de las pantallas de acceso: logo, una frase que va cambiando y una mini
 * tarjeta de ejemplo que se anima (cifra que sube, barra que se llena, chips flotando).
 * Todo es decorativo: los datos son de ejemplo y quedan fuera de la accesibilidad.
 */
export function Hero() {
  return (
    <section className="relative z-0 shrink-0 px-6 pb-11 pt-[calc(1.25rem+env(safe-area-inset-top))] bajo:pb-8 minimo:pb-7 minimo:pt-[calc(0.875rem+env(safe-area-inset-top))] lg:flex lg:flex-col lg:justify-center lg:px-16 lg:py-12">
      <div className="auth-escalonado">
        <Logo fondo="oscuro" />
        {/* En celulares bajos solo el logo: la frase empujaría el formulario. */}
        <p className="mt-4 font-display text-xl font-bold leading-tight [@media(max-height:760px)_and_(max-width:1023px)]:hidden lg:mt-10 lg:text-5xl">
          Tu plata, simple:
          <br />
          <FraseRotativa />
        </p>
        <NovedadesMovil />
      </div>
      <NovedadesDesktop />
      <MiniTablero />
    </section>
  );
}

function FraseRotativa() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reducirMovimiento()) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % FRASES.length), 2800);
    return () => window.clearInterval(id);
  }, []);
  return (
    <>
      {/* Para lectores de pantalla, todas las frases juntas y sin cambiar. */}
      <span className="sr-only">{FRASES.join(' ')}</span>
      <span className="relative inline-block overflow-hidden align-bottom" aria-hidden>
        <span key={i} className="auth-palabra inline-block text-gold-light">
          {FRASES[i]}
        </span>
      </span>
    </>
  );
}

/** Cuenta de 0 a `hasta` en `ms` (con frenado al final). */
function useContador(hasta: number, ms = 1600) {
  const [valor, setValor] = useState(() => (reducirMovimiento() ? hasta : 0));
  useEffect(() => {
    if (reducirMovimiento()) return;
    let cuadro = 0;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = Math.min((ahora - inicio) / ms, 1);
      setValor(Math.round(hasta * (1 - Math.pow(1 - t, 3))));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [hasta, ms]);
  return valor;
}

function MiniTablero() {
  const saldo = useContador(184500);
  const [lleno, setLleno] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLleno(true), 400);
    return () => window.clearTimeout(id);
  }, []);

  return (
    // Solo en celulares altos (si no, empujaría el formulario y habría scroll). En desktop
    // su lugar lo ocupa "Ya disponible / Próximamente".
    <div className="relative mx-auto mt-6 hidden w-full max-w-xs alto:block lg:hidden" aria-hidden>
      <div className="auth-flotar rounded-2xl border border-primary-foreground/15 bg-primary-foreground/10 p-4 shadow-2xl backdrop-blur-md lg:p-6">
        <p className="text-xs opacity-75">Te queda este mes</p>
        <p className="font-display text-3xl font-bold tabular-nums lg:text-4xl">
          $ {saldo.toLocaleString('es-AR')}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-primary-foreground/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-gold to-gold-light transition-[width] ease-out"
            style={{ width: lleno ? '62%' : '0%', transitionDuration: '1600ms' }}
          />
        </div>
        <p className="mt-1.5 text-[11px] opacity-75">Egresos: 62 % de los ingresos</p>
      </div>

      <Chip className="-right-3 -top-4 lg:-right-10" demora="0.5s" flotar="-2s">
        ☕ Café <span className="opacity-70">-$ 3.500</span>
      </Chip>
      <Chip className="-bottom-5 -left-2 lg:-left-8" demora="0.8s" flotar="-4s">
        🎯 Vacaciones <span className="text-gold-light">72 %</span>
      </Chip>
      <Chip className="-right-6 bottom-6 hidden lg:flex" demora="1.1s" flotar="-1s">
        💳 Cuota 3 de 6
      </Chip>
    </div>
  );
}

function Chip({
  children,
  className,
  demora,
  flotar,
}: {
  children: React.ReactNode;
  className?: string;
  demora: string;
  flotar: string;
}) {
  return (
    <span className={cn('auth-pop absolute flex', className)} style={{ animationDelay: demora }}>
      <span
        className="auth-flotar flex items-center gap-1.5 whitespace-nowrap rounded-full border border-primary-foreground/15 bg-primary/80 px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur"
        style={{ animationDelay: flotar }}
      >
        {children}
      </span>
    </span>
  );
}
