import type { ReactNode } from 'react';
import { Hero } from './Hero';

interface AuthLayoutProps {
  titulo: ReactNode;
  descripcion?: string;
  children: ReactNode;
  pie?: ReactNode;
}

/**
 * Marco de las pantallas públicas, siempre del alto exacto de la pantalla y sin scroll
 * (ni horizontal ni vertical). En el celular: hero azul compacto arriba y el formulario en
 * una hoja blanca que sube desde abajo (como una app). En desktop: hero a la izquierda y el
 * formulario en una tarjeta a la derecha.
 */
export function AuthLayout({ titulo, descripcion, children, pie }: AuthLayoutProps) {
  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-primary text-primary-foreground lg:grid lg:grid-cols-2">
      <FondoAnimado />

      <Hero />

      {/* overflow-y-auto solo como red: el contenido está pensado para entrar sin scroll. */}
      <section className="auth-hoja relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden rounded-t-[1.75rem] bg-background px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 text-foreground bajo:pt-5 minimo:pt-3 shadow-[0_-12px_40px_-12px_hsl(var(--primary)/0.5)] lg:m-auto lg:max-h-[calc(100dvh-1.5rem)] lg:w-full lg:max-w-md lg:flex-none lg:rounded-3xl lg:px-8 lg:py-6 lg:shadow-2xl">
        <div className="auth-escalonado space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight minimo:text-xl">
            {titulo}
          </h1>
          {descripcion && <p className="text-sm text-muted-foreground">{descripcion}</p>}
        </div>
        <div className="mt-5 minimo:mt-3">{children}</div>
        {pie && (
          <div className="mt-auto pt-5 text-center bajo:pt-4 minimo:pt-2 text-sm text-muted-foreground">
            {pie}
          </div>
        )}
      </section>
    </main>
  );
}

/** Manchas de luz que se mueven despacio + grilla tenue. Todo decorativo. */
function FondoAnimado() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="auth-grilla absolute inset-0" />
      <div className="auth-mancha -left-24 -top-24 h-72 w-72 bg-gold/40" />
      <div
        className="auth-mancha -right-20 top-10 h-64 w-64 bg-chart-ingresos/50"
        style={{ animationDelay: '-6s' }}
      />
      <div
        className="auth-mancha bottom-0 left-1/3 h-80 w-80 bg-gold-light/20 lg:bottom-10"
        style={{ animationDelay: '-12s' }}
      />
    </div>
  );
}
