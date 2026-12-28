import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** Dónde estaba el scroll de cada entrada del historial (para volver atrás). */
const posiciones = new Map<string, number>();

/**
 * El admin scrollea dentro de `<main>`, no en la ventana, así que el navegador no lo maneja:
 * sin esto, cada pantalla abría con el scroll de la anterior.
 * - Página nueva (link, botón o navigate): arranca arriba de todo.
 * - Volver atrás o adelante: vuelve a donde estaba esa pantalla (arriba si no se sabe).
 * - Cambios de filtros en la misma pantalla (solo query o hash): no salta.
 */
/** `contenedor`: el elemento que scrollea (null mientras no está montado). */
export function useArribaAlCambiarDePagina(contenedor: HTMLElement | null) {
  const { pathname, key } = useLocation();
  const tipo = useNavigationType();
  const anterior = useRef(pathname);
  const claveActual = useRef(key);
  useLayoutEffect(() => {
    claveActual.current = key;
  }, [key]);

  // Guarda la posición mientras se scrollea (después del cambio ya no sirve: el contenido es otro).
  useEffect(() => {
    const el = contenedor;
    if (!el) return;
    const guardar = () => posiciones.set(claveActual.current, el.scrollTop);
    el.addEventListener('scroll', guardar, { passive: true });
    return () => el.removeEventListener('scroll', guardar);
  }, [contenedor]);

  useLayoutEffect(() => {
    const el = contenedor;
    if (!el || pathname === anterior.current) return;
    anterior.current = pathname;
    const top = tipo === 'POP' ? (posiciones.get(key) ?? 0) : 0;
    el.scrollTo({ top, left: 0, behavior: 'instant' });
  }, [contenedor, pathname, key, tipo]);
}
