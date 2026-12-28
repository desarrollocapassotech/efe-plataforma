import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Raiz } from './Raiz';

function armar() {
  const router = createMemoryRouter(
    [
      {
        Component: Raiz,
        children: [
          { path: '/mas/ons', element: <p>listado</p> },
          { path: '/mas/ons/comparar', element: <p>comparar</p> },
        ],
      },
    ],
    { initialEntries: ['/mas/ons'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('ArribaAlCambiarDePagina', () => {
  let scrollTo: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  });
  afterEach(() => vi.restoreAllMocks());

  it('no mueve nada al abrir la primera página', () => {
    armar();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('vuelve arriba al entrar a otra página', async () => {
    const router = armar();
    await act(() => router.navigate('/mas/ons/comparar?t=A,B'));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('no salta cuando solo cambian los filtros de la misma página', async () => {
    const router = armar();
    await act(() => router.navigate('/mas/ons?orden=tir', { replace: true }));
    await act(() => router.navigate('/mas/ons?orden=plazo'));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('al volver atrás deja la posición al navegador', async () => {
    const router = armar();
    await act(() => router.navigate('/mas/ons/comparar'));
    scrollTo.mockClear();
    await act(() => router.navigate(-1));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
