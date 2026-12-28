import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useArribaAlCambiarDePagina } from './useArribaAlCambiarDePagina';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let contenedor: HTMLDivElement;
let root: Root;
beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
});
afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
});

function Marco() {
  const [contenido, setContenido] = useState<HTMLElement | null>(null);
  useArribaAlCambiarDePagina(contenido);
  return (
    <main ref={setContenido} data-testid="contenido">
      <Outlet />
    </main>
  );
}

function armar() {
  const router = createMemoryRouter(
    [
      {
        element: <Marco />,
        children: [
          { path: '/bonds', element: <p>ONs</p> },
          { path: '/bonds/:id/edit', element: <p>editar</p> },
        ],
      },
    ],
    { initialEntries: ['/bonds'] },
  );
  act(() => root.render(<RouterProvider router={router} />));
  const main = contenedor.querySelector<HTMLElement>('[data-testid="contenido"]')!;
  const scrollTo = vi.fn();
  main.scrollTo = scrollTo as unknown as typeof main.scrollTo;
  const scrollear = (top: number) => {
    main.scrollTop = top;
    main.dispatchEvent(new Event('scroll'));
  };
  return { router, scrollTo, scrollear };
}

describe('useArribaAlCambiarDePagina', () => {
  it('abre arriba la página nueva', async () => {
    const { router, scrollTo, scrollear } = armar();
    scrollear(600);
    await act(() => router.navigate('/bonds/1/edit'));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('no salta cuando solo cambian los filtros', async () => {
    const { router, scrollTo, scrollear } = armar();
    scrollear(600);
    await act(() => router.navigate('/bonds?q=ypf', { replace: true }));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('al volver atrás vuelve a donde estaba', async () => {
    const { router, scrollTo, scrollear } = armar();
    scrollear(600);
    await act(() => router.navigate('/bonds/1/edit'));
    scrollear(120);
    scrollTo.mockClear();
    await act(() => router.navigate(-1));
    expect(scrollTo).toHaveBeenCalledWith({ top: 600, left: 0, behavior: 'instant' });
  });
});
