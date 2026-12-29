import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorDeRuta } from './ErrorDeRuta';

function abrir(error: Error) {
  const router = createMemoryRouter([
    {
      path: '/',
      errorElement: <ErrorDeRuta />,
      lazy: () => Promise.reject(error),
    },
  ]);
  render(<RouterProvider router={router} />);
}

describe('ErrorDeRuta', () => {
  const reload = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    vi.stubGlobal('location', { ...window.location, reload });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    reload.mockReset();
  });

  it('con un archivo de una versión anterior recarga sola', async () => {
    abrir(new TypeError('Failed to fetch dynamically imported module: /assets/X-1.js'));
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('si ya recargó hace poco, muestra el botón Recargar', async () => {
    sessionStorage.setItem('efe:recarga-por-version', String(Date.now()));
    abrir(new TypeError('Failed to fetch dynamically imported module: /assets/X-1.js'));
    expect(await screen.findByRole('button', { name: 'Recargar' })).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it('otro error no recarga solo', async () => {
    abrir(new Error('algo se rompió'));
    expect(await screen.findByText('No pudimos abrir esta pantalla')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });
});
