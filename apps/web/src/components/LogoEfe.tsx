import { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * El "EC" de EFE Capital en SVG (redibujado del logo: la E abierta, la barra dorada en
 * degradé y la C). Liviano y nítido en cualquier tamaño, sin pedir imágenes. Con
 * `animado`, cada pieza se mueve por separado (estilos en index.css, `.logo-efe`).
 */
export function LogoEfe({
  fondo = 'claro',
  animado = false,
  className,
  titulo,
}: {
  /** "claro": EC negro (fondos claros). "oscuro": EC blanco (fondos azules). */
  fondo?: 'claro' | 'oscuro';
  animado?: boolean;
  className?: string;
  /** Texto para lectores de pantalla; sin él, es decorativo. */
  titulo?: string;
}) {
  const id = `oro-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="90 270 890 530"
      className={cn('logo-efe', animado && 'logo-efe--animado', className)}
      role={titulo ? 'img' : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      fill={fondo === 'oscuro' ? '#FFFFFF' : '#000000'}
    >
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#FADC5C" />
          <stop offset="1" stopColor="#9E7C00" />
        </linearGradient>
      </defs>
      {/* E: brazo de arriba y de abajo (se abren desde el centro). */}
      <path className="logo-efe__e-arriba" d="M166 291h320v56H221v125h-55z" />
      <path className="logo-efe__e-abajo" d="M166 579h55v132h277v47H166z" />
      {/* Barra dorada: el corazón de la marca. */}
      <rect
        className="logo-efe__barra"
        x="108"
        y="500"
        width="390"
        height="52"
        fill={`url(#${id})`}
      />
      {/* C: se dibuja como un trazo. */}
      <path
        className="logo-efe__c"
        d="M944.8 366.2A233 233 0 1 0 944.8 695.8"
        fill="none"
        stroke={fondo === 'oscuro' ? '#FFFFFF' : '#000000'}
        strokeWidth="51"
        pathLength={100}
      />
    </svg>
  );
}
