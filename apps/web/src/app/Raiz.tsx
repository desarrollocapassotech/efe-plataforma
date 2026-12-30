import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { MarcaQa } from '@/components/MarcaQa';

/**
 * Al entrar a una página nueva (link, botón o navigate) la pantalla arranca arriba de todo.
 * - Volver atrás o adelante (POP) no toca nada: queda la restauración del navegador.
 * - Cambios de filtros dentro de la misma página (solo query o hash) tampoco: no salta.
 * Va en useLayoutEffect para mover el scroll antes de que se dibuje la página nueva.
 */
export function ArribaAlCambiarDePagina() {
  const { pathname } = useLocation();
  const tipo = useNavigationType();
  const anterior = useRef(pathname);

  useLayoutEffect(() => {
    if (pathname === anterior.current) return;
    anterior.current = pathname;
    if (tipo !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, tipo]);

  return null;
}

/** Raíz de todas las rutas: comportamiento común a cualquier pantalla. */
export function Raiz() {
  return (
    <>
      <ArribaAlCambiarDePagina />
      <MarcaQa />
      <Outlet />
    </>
  );
}
