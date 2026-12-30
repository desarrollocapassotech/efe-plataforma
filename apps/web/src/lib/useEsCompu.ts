import { useEffect, useState } from 'react';

/** Desde qué ancho se considera compu: el mismo corte "lg" de Tailwind (1024 px). */
const CONSULTA = '(min-width: 1024px)';

const coincide = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(CONSULTA).matches
    : false;

/**
 * Si la pantalla es de compu. Mobile first: sin matchMedia (ej. en los tests) responde que no.
 * Se actualiza al cambiar el ancho de la ventana.
 */
export function useEsCompu(): boolean {
  const [es, setEs] = useState(coincide);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(CONSULTA);
    const cambio = () => setEs(mq.matches);
    cambio();
    mq.addEventListener('change', cambio);
    return () => mq.removeEventListener('change', cambio);
  }, []);
  return es;
}
