import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ONAdmin } from '@efe/shared/schemas';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => ({ cargarPrecios: vi.fn(), traerTablaIOL: vi.fn() }));
vi.mock('@/lib/obligaciones', async (original) => ({
  ...(await original<typeof import('@/lib/obligaciones')>()),
  onsApi: api,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { PegarPreciosDialog } = await import('./PreciosDialogs');

const on = (id: string, ticker: string, monedaEmision: ONAdmin['monedaEmision']): ONAdmin => ({
  id,
  ticker,
  nombre: `${ticker} Clase 1`,
  monedaEmision,
  ley: 'ARGENTINA',
  fechaEmision: '2025-01-01',
  fechaVencimiento: '2030-01-01',
  tasaAnual: '8.0000',
  tipoTasa: 'FIJA',
  descripcionTasa: null,
  frecuencia: 'SEMESTRAL',
  amortizacion: 'Al vencimiento',
  calificacion: null,
  calificadora: null,
  laminaMinima: null,
  monedaPago: null,
  enMonitor: false,
  enCurvaPrincipal: false,
  revisar: false,
  camposRevisar: [],
  origenDatos: null,
  motivoRevision: null,
  precio: null,
  emisor: {
    id: 'e',
    nombre: 'Emisor',
    sector: null,
    clasificacion: null,
    criterio: null,
    clasificadoEn: null,
  },
  notas: null,
  publicada: true,
  flujos: [{ fecha: '2030-01-01', interes: '4', amortizacion: '100' }],
  precios: [],
  actualizadoEn: '2026-12-01T10:00:00.000Z',
});

const ONS = [on('a', 'YMCXO', 'USD'), on('b', 'MGCHO', 'USD'), on('c', 'GNCXO', 'DOLAR_LINKED')];

let contenedor: HTMLDivElement;
let root: Root;
const cerrar = vi.fn();

beforeEach(async () => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
  api.cargarPrecios.mockReset().mockResolvedValue({ actualizadas: 1 });
  cerrar.mockReset();
  const qc = new QueryClient();
  await act(async () => {
    root.render(
      <QueryClientProvider client={qc}>
        <PegarPreciosDialog abierto ons={ONS} onOpenChange={cerrar} />
      </QueryClientProvider>,
    );
  });
});
afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
});

const escribir = (selector: string, texto: string) => {
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  act(() => {
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, texto);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const boton = (texto: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(texto))!;

describe('PegarPreciosDialog', () => {
  it('lee la tabla pegada, muestra el resumen y guarda solo lo encontrado', async () => {
    escribir('#peg-texto', 'YMCXO\t102.000,00\nYMCXD\t98,50\t0,4%\nARC1D\t100,00');
    escribir('#peg-fecha', '2026-12-17');
    await act(async () => {
      document
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(document.body.textContent).toContain('1 precio para guardar');
    expect(document.body.textContent).toContain('No están en la tabla: MGCHO');
    expect(document.body.textContent).toContain('se cargan a mano: GNCXO');
    await act(async () => {
      boton('Guardar precios').click();
    });
    await act(async () => {});
    expect(api.cargarPrecios).toHaveBeenCalledWith({
      fecha: '2026-12-17',
      precios: [{ onId: 'a', precio: '98.50' }],
    });
    expect(cerrar).toHaveBeenCalledWith(false);
  });

  it('trae la tabla de IOL y la muestra para revisar antes de guardar', async () => {
    api.traerTablaIOL.mockResolvedValue({
      fuente: 'IOL (tabla pública)',
      texto: 'Símbolo\tÚltimo Operado\nYMCXD Empresa\t97,25\nMGCHD\t-',
      filas: 3,
      traidaEn: '2026-12-28T17:20:00.000Z',
    });
    await act(async () => {
      boton('Traer de IOL').click();
    });
    await act(async () => {});
    expect(api.traerTablaIOL).toHaveBeenCalled();
    expect(document.body.textContent).toContain('1 precio para guardar');
    expect(document.body.textContent).toContain('97,25');
    expect(api.cargarPrecios).not.toHaveBeenCalled();
  });
});
