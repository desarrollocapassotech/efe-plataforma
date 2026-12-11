import { cn } from '@/lib/utils';
import { LogoEfe } from './LogoEfe';

interface LogoProps {
  /** "claro" para fondos claros (EC negro), "oscuro" para barras azules (EC blanco). */
  fondo?: 'claro' | 'oscuro';
  conTexto?: boolean;
  className?: string;
}

/** Marca de EFE Capital: el EC del logo (SVG) + "EFE CAPITAL" en Montserrat espaciada. */
export function Logo({ fondo = 'claro', conTexto = true, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoEfe
        fondo={fondo}
        titulo={conTexto ? undefined : 'EFE Capital'}
        className="h-[22px] w-auto"
      />
      {conTexto && (
        <span
          className={cn(
            'font-display text-sm font-semibold uppercase tracking-[0.2em]',
            fondo === 'oscuro' ? 'text-sidebar-accent-foreground' : 'text-foreground',
          )}
        >
          EFE Capital
        </span>
      )}
    </span>
  );
}
