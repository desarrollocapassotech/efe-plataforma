import { HelpCircle } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

/**
 * Ícono sutil de ayuda que abre un globito con la explicación (mismo patrón que Faktia). Saca
 * texto de la pantalla y lo deja a mano para quien lo necesite. Se abre tocándolo o con un click;
 * se cierra con Escape, con un click afuera o tocándolo de nuevo.
 */
export function Ayuda({
  children,
  etiqueta = 'Ayuda',
  className = '',
}: {
  children: ReactNode;
  etiqueta?: string;
  className?: string;
}) {
  const [abierta, setAbierta] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierta(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierta(false);
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  return (
    <span
      ref={ref}
      className={`relative inline-flex align-middle normal-case tracking-normal ${className}`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAbierta((v) => !v);
        }}
        aria-label={etiqueta}
        aria-expanded={abierta}
        aria-controls={id}
        className={`relative inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors before:absolute before:-inset-2 before:content-[''] hover:bg-muted hover:text-foreground ${
          abierta ? 'bg-muted text-foreground' : 'text-muted-foreground'
        }`}
      >
        <HelpCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden />
      </button>
      {abierta && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-1/2 top-full z-[60] mt-1.5 block w-72 max-w-[80vw] -translate-x-1/2 whitespace-normal rounded-md border bg-popover p-3 text-left text-[13px] font-normal leading-relaxed text-popover-foreground shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
}
