import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { InformePage } from './InformePage';
import { InformesPage } from './InformesPage';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api }));

const base = {
  categoria: 'RENTA_FIJA',
  acceso: 'TODOS',
  publicadoEn: '2026-12-17T15:00:00.000Z',
  bloqueado: false,
} as const;

function montar(ruta: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/mas/informes" element={<InformesPage />} />
          <Route path="/mas/informes/:slug" element={<InformePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// Con llaves: si el hook devuelve una función, vitest la toma como limpieza y la llama.
beforeEach(() => {
  api.mockReset();
});

describe('InformesPage', () => {
  it('lista los informes, marca los Premium y filtra por categoría', async () => {
    api.mockImplementation(async (ruta: string) => {
      return {
        items: ruta.includes('categoria=DOLAR_E_INFLACION')
          ? []
          : [
              { ...base, slug: 'bonos', titulo: 'Qué pasa con los bonos', resumen: 'Resumen A' },
              {
                ...base,
                slug: 'tasas',
                titulo: 'Tasas en baja',
                resumen: 'Resumen B',
                acceso: 'PREMIUM',
                bloqueado: true,
              },
            ],
        nextCursor: null,
      };
    });
    montar('/mas/informes');

    expect(await screen.findByText('Qué pasa con los bonos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Tasas en baja/ })).toHaveAttribute(
      'href',
      '/mas/informes/tasas',
    );
    expect(screen.getAllByText('Premium')).toHaveLength(1);
    expect(screen.getAllByText(/Renta fija · 17 de diciembre de 2026/)).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: /Todos los temas/ }));
    await userEvent.click(await screen.findByRole('radio', { name: 'Dólar e inflación' }));
    expect(await screen.findByText('No hay informes de esta categoría')).toBeInTheDocument();
    expect(api).toHaveBeenLastCalledWith('/informes?limit=20&categoria=DOLAR_E_INFLACION');
    // El botón muestra el tema elegido, así se sabe qué se está viendo.
    expect(screen.getByRole('button', { name: /Dólar e inflación/ })).toBeInTheDocument();
  });

  it('sin informes publicados no muestra el filtro de temas', async () => {
    api.mockResolvedValue({ items: [], nextCursor: null });
    montar('/mas/informes');

    expect(await screen.findByText('Todavía no hay informes')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Todos los temas/ })).not.toBeInTheDocument();
  });
});

describe('InformePage', () => {
  it('muestra el cuerpo en Markdown con tablas', async () => {
    api.mockResolvedValue({
      ...base,
      slug: 'bonos',
      titulo: 'Qué pasa con los bonos',
      resumen: 'Resumen A',
      cuerpo: '## Qué está pasando\n\n| Bono | TIR |\n| --- | --- |\n| AL30 | 9% |',
    });
    montar('/mas/informes/bonos');

    expect(await screen.findByRole('heading', { name: 'Qué está pasando' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'AL30' })).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/informes/bonos');
  });

  it('a un informe Premium bloqueado le muestra solo el resumen', async () => {
    api.mockResolvedValue({
      ...base,
      slug: 'tasas',
      titulo: 'Tasas en baja',
      resumen: 'Solo esto se ve',
      acceso: 'PREMIUM',
      bloqueado: true,
      cuerpo: null,
    });
    montar('/mas/informes/tasas');

    expect(await screen.findByText('Solo esto se ve')).toBeInTheDocument();
    expect(screen.getByText('Este informe completo es para el plan Premium')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('si no existe, lo dice', async () => {
    api.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'No existe'));
    montar('/mas/informes/otro');
    expect(await screen.findByText('No encontramos este informe')).toBeInTheDocument();
  });
});
