import { Check, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';

const DISPONIBLE = [
  'Registrá tus ingresos y gastos',
  'Controlá tus tarjetas y cuotas',
  'Armá tus objetivos de ahorro',
];

const PROXIMAMENTE =
  'informes de economía y mercados, carteras sugeridas, análisis de obligaciones negociables y acciones, asistente financiero con IA.';

/** Lo que ya está y lo que se viene, para que se entienda que la app recién empieza. */
function Contenido({ oscuro }: { oscuro?: boolean }) {
  return (
    <div className="space-y-4">
      <div>
        <p
          className={cn(
            'text-xs font-semibold uppercase tracking-wider',
            oscuro ? 'text-gold-light' : 'text-gold',
          )}
        >
          Ya disponible
        </p>
        <ul className="mt-2 space-y-1.5">
          {DISPONIBLE.map((texto, i) => (
            <li
              key={texto}
              className="auth-pop flex items-center gap-2 text-sm"
              style={{ animationDelay: `${0.3 + i * 0.12}s` }}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
              </span>
              {texto}
            </li>
          ))}
        </ul>
      </div>
      <p className={cn('text-sm leading-relaxed', oscuro ? 'opacity-85' : 'text-muted-foreground')}>
        <strong className={oscuro ? 'text-gold-light' : 'text-foreground'}>Próximamente:</strong>{' '}
        {PROXIMAMENTE} <strong>¡Y esto recién empieza!</strong>
      </p>
    </div>
  );
}

/** Desktop: tarjeta de vidrio en el hero. */
export function NovedadesDesktop() {
  return (
    <div className="auth-flotar mt-10 hidden max-w-md rounded-2xl border border-primary-foreground/15 bg-primary-foreground/10 p-6 shadow-2xl backdrop-blur-md lg:block [@media(max-height:700px)]:mt-6 [@media(max-height:700px)]:p-5">
      <Contenido oscuro />
    </div>
  );
}

/** Celular: botón compacto que abre la info en una hoja (así la pantalla sigue sin scroll). */
export function NovedadesMovil() {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="auth-pop mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1.5 text-xs font-medium backdrop-blur transition hover:bg-primary-foreground/20"
        style={{ animationDelay: '0.6s' }}
      >
        <Sparkles className="h-3.5 w-3.5 text-gold-light" aria-hidden />
        Qué hay y qué se viene
      </button>
      <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo="Esto recién empieza">
        <Contenido />
      </Panel>
    </div>
  );
}
