import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InformeAdmin } from '@efe/shared/schemas';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const informe: InformeAdmin = {
  id: 'i1',
  slug: 'dolar-noviembre',
  titulo: 'Dólar en noviembre',
  resumen: 'Qué pasó',
  cuerpo: '## Qué está pasando\n\nTexto',
  categoria: 'DOLAR_E_INFLACION',
  acceso: 'TODOS',
  publicadoEn: null,
  creadoEn: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
};

const api = vi.hoisted(() => ({
  obtener: vi.fn(),
  crear: vi.fn(),
  editar: vi.fn(),
  publicar: vi.fn(),
  listar: vi.fn(),
  eliminar: vi.fn(),
}));
vi.mock('@/lib/informes', async (original) => ({
  ...(await original<typeof import('@/lib/informes')>()),
  informesApi: api,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { InformeEditor } = await import('./InformeEditor');

let contenedor: HTMLDivElement;
let root: Root;

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
  for (const f of Object.values(api)) f.mockReset();
  api.obtener.mockResolvedValue(informe);
  api.editar.mockImplementation(async (_id: string, datos: Partial<InformeAdmin>) => ({
    ...informe,
    ...datos,
  }));
});
afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
});

const montar = async (ruta: string) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[ruta]}>
          <Routes>
            <Route path="/reports/new" element={<InformeEditor />} />
            <Route path="/reports/:id/edit" element={<InformeEditor />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  // Espera a que cargue la consulta y aparezca el formulario.
  for (let i = 0; i < 20 && !contenedor.querySelector('form'); i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
};

const escribir = (selector: string, texto: string) => {
  const el = contenedor.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!;
  act(() => {
    setter.call(el, texto);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const enviar = async () => {
  await act(async () => {
    contenedor
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {});
};

describe('InformeEditor', () => {
  it('carga el informe y guarda los cambios sin perder la categoría', async () => {
    await montar('/reports/i1/edit');
    expect(contenedor.querySelector<HTMLInputElement>('#inf-titulo')!.value).toBe(
      'Dólar en noviembre',
    );
    escribir('#inf-titulo', 'Dólar e inflación en noviembre');
    await enviar();
    expect(api.editar).toHaveBeenCalledWith('i1', {
      titulo: 'Dólar e inflación en noviembre',
      resumen: 'Qué pasó',
      cuerpo: '## Qué está pasando\n\nTexto',
      categoria: 'DOLAR_E_INFLACION',
      acceso: 'TODOS',
    });
    expect(api.publicar).not.toHaveBeenCalled();
  });

  it('sin categoría no guarda y lo marca', async () => {
    await montar('/reports/new');
    escribir('#inf-titulo', 'Nuevo');
    escribir('#inf-resumen', 'Resumen');
    escribir('#inf-cuerpo', 'Texto');
    await enviar();
    expect(api.crear).not.toHaveBeenCalled();
    expect(contenedor.textContent).toContain('Elegí una categoría');
  });
});
