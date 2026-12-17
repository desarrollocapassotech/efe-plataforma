import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Client } from '@/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
document.queryCommandState = () => false;
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const updateClient = vi.fn(async () => {});
const addClient = vi.fn(async () => {});

const cliente: Client = {
  id: 'c1',
  faktiaReferencia: 'c1',
  firstName: 'Ana',
  lastName: 'Pérez',
  email: 'ana@example.com',
  phone: '+54 11 1234-5678',
  investorProfile: 'moderado' as Client['investorProfile'],
  objectives: '<p>Ahorrar</p>',
  investmentHorizon: '5 años',
  brokers: ['IOL'],
  notes: [
    { text: 'Nota vieja', date: '2026-12-01T10:00:00.000Z' },
    { text: 'Otra nota', date: '2026-12-05T10:00:00.000Z' },
  ],
  lastContact: new Date(),
  createdAt: new Date(),
};

vi.mock('@/stores/dataStore', () => ({
  useDataStore: () => ({
    clients: [cliente],
    addClient,
    updateClient,
    brokers: [{ id: 'b1', name: 'IOL' }],
    planes: [],
    eliminarCliente: vi.fn(),
    messages: [],
    documents: [],
  }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const { ClientForm } = await import('./ClientForm');

let contenedor: HTMLDivElement;
let root: Root;

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
  updateClient.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
});

const montar = () =>
  act(() =>
    root.render(
      <MemoryRouter initialEntries={['/clients/c1/edit']}>
        <Routes>
          <Route path="/clients/:id/edit" element={<ClientForm />} />
          <Route path="/clients" element={<p>lista</p>} />
        </Routes>
      </MemoryRouter>,
    ),
  );

const escribirNota = (texto: string) => {
  const area = contenedor.querySelector<HTMLTextAreaElement>('#notes')!;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(area, texto);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const enviar = async () => {
  const form = contenedor.querySelector('form')!;
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
};

describe('ClientForm · notas internas', () => {
  it('muestra las notas ya guardadas del cliente', () => {
    montar();
    const lista = contenedor.querySelector('[aria-label="Notas guardadas"]');
    expect(lista?.textContent).toContain('Nota vieja');
    expect(contenedor.querySelector<HTMLTextAreaElement>('#notes')!.value).toBe('');
  });

  it('guarda la nota nueva sin perder las anteriores', async () => {
    montar();
    escribirNota('Llamar el lunes');
    await enviar();
    expect(updateClient).toHaveBeenCalledTimes(1);
    const [, payload] = updateClient.mock.calls[0] as unknown as [string, Partial<Client>];
    expect(payload.notes?.map((n) => n.text)).toEqual([
      'Nota vieja',
      'Otra nota',
      'Llamar el lunes',
    ]);
  });

  const boton = (nombre: string, n = 0) =>
    [...document.body.querySelectorAll<HTMLButtonElement>('button')].filter(
      (b) => b.getAttribute('aria-label') === nombre || b.textContent?.trim() === nombre,
    )[n]!;
  const click = async (b: HTMLButtonElement) => {
    await act(async () => {
      b.click();
    });
  };

  it('edita una nota guardada en el momento, conservando su fecha', async () => {
    montar();
    // La más nueva va primero: "Otra nota"
    await click(boton('Editar nota', 0));
    const area = document.body.querySelector<HTMLTextAreaElement>(
      '[aria-label="Texto de la nota"]',
    )!;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(area, 'Otra nota corregida');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(boton('Guardar nota'));
    expect(updateClient).toHaveBeenCalledWith('c1', {
      notes: [
        { text: 'Nota vieja', date: '2026-12-01T10:00:00.000Z' },
        { text: 'Otra nota corregida', date: '2026-12-05T10:00:00.000Z' },
      ],
    });
  });

  it('pide confirmación antes de borrar una nota', async () => {
    montar();
    // La segunda de la lista es la más vieja
    await click(boton('Borrar nota', 1));
    expect(updateClient).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('¿Borrar esta nota?');
    const confirmar = [
      ...document.body.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'),
    ].find((b) => b.textContent?.trim() === 'Borrar nota')!;
    await click(confirmar);
    expect(updateClient).toHaveBeenCalledWith('c1', {
      notes: [{ text: 'Otra nota', date: '2026-12-05T10:00:00.000Z' }],
    });
  });
});
