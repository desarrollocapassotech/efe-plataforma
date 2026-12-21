import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Ayuda } from './Ayuda';
import { AyudaGlobal } from './AyudaGlobal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let contenedor: HTMLDivElement;
let root: Root;
const montar = (ui: ReactNode) => act(() => root.render(ui));
const cartel = () => document.querySelector('[role="tooltip"]');
const conTexto = (texto: string) =>
  [...contenedor.querySelectorAll('span, button')].find((e) => e.textContent === texto)!;
const evento = (tipo: string, el: Element, pointerType: string) => {
  const e = Object.assign(new Event(tipo, { bubbles: true }), { pointerType, clientX: 0 });
  act(() => {
    el.dispatchEvent(e);
  });
};

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
});
afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
  vi.useRealTimers();
});

describe('Ayuda', () => {
  it('abre la explicación al tocar el "?" y la cierra con Escape', () => {
    montar(<Ayuda etiqueta="Qué es la ley">Bajo qué ley se emitió.</Ayuda>);
    expect(cartel()).toBeNull();
    const boton = contenedor.querySelector('button[aria-label="Qué es la ley"]')!;
    act(() => (boton as HTMLButtonElement).click());
    expect(cartel()?.textContent).toBe('Bajo qué ley se emitió.');
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(cartel()).toBeNull();
  });
});

describe('AyudaGlobal', () => {
  it('muestra data-tooltip al quedarse con el mouse encima', () => {
    vi.useFakeTimers();
    montar(
      <>
        <AyudaGlobal />
        <span data-tooltip="Está en el monitor de EFE">Monitor</span>
      </>,
    );
    evento('pointerover', conTexto('Monitor'), 'mouse');
    expect(cartel()).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    expect(cartel()?.textContent).toBe('Está en el monitor de EFE');
  });

  it('con el dedo solo aparece en lo marcado para tocar', () => {
    montar(
      <>
        <AyudaGlobal />
        <span data-tooltip="Sin toque">Común</span>
        <span data-tooltip="Hay que confirmar un dato" data-tooltip-toque="">
          Revisar
        </span>
      </>,
    );
    evento('pointerdown', conTexto('Común'), 'touch');
    expect(cartel()).toBeNull();
    evento('pointerdown', conTexto('Revisar'), 'touch');
    expect(cartel()?.textContent).toBe('Hay que confirmar un dato');
  });

  it('un botón que es solo un ícono muestra su nombre', () => {
    vi.useFakeTimers();
    montar(
      <>
        <AyudaGlobal />
        <button type="button" aria-label="Editar">
          <svg />
        </button>
      </>,
    );
    evento('pointerover', contenedor.querySelector('button[aria-label="Editar"]')!, 'mouse');
    act(() => vi.advanceTimersByTime(500));
    expect(cartel()?.textContent).toBe('Editar');
  });
});
