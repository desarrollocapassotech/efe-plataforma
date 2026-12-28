import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { entreElegidas, ListaVarias, textoElegidas } from './BarraFiltros';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OPCIONES = [
  { valor: 'AAA', nombre: 'AAA' },
  { valor: 'AA', nombre: 'AA' },
  { valor: 'BBB', nombre: 'BBB' },
];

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

const opcion = (nombre: string) =>
  [...contenedor.querySelectorAll<HTMLButtonElement>('[role="menuitemcheckbox"]')].find(
    (b) => b.textContent === nombre,
  )!;
const tocar = (b: HTMLElement) => act(() => b.click());

describe('filtros de varias opciones', () => {
  it('sin nada elegido pasa todo; con elegidas, solo esas', () => {
    expect(entreElegidas([], 'AA')).toBe(true);
    expect(entreElegidas([], null)).toBe(true);
    expect(entreElegidas(['AAA', 'AA'], 'AA')).toBe(true);
    expect(entreElegidas(['AAA'], 'AA')).toBe(false);
    expect(entreElegidas(['AAA'], null)).toBe(false);
  });

  it('el botón muestra la elegida o cuántas hay', () => {
    expect(textoElegidas(OPCIONES, [])).toBeNull();
    expect(textoElegidas(OPCIONES, ['AA'])).toBe('AA');
    expect(textoElegidas(OPCIONES, ['AA', 'BBB'])).toBe('2 elegidas');
  });

  it('deja tildar y destildar varias', () => {
    const Prueba = () => {
      const [v, setV] = useState<string[]>([]);
      return (
        <>
          <ListaVarias opciones={OPCIONES} valores={v} onCambiar={setV} />
          <output>{v.join('|')}</output>
        </>
      );
    };
    act(() => root.render(<Prueba />));
    const salida = () => contenedor.querySelector('output')!.textContent;
    tocar(opcion('AAA'));
    tocar(opcion('BBB'));
    expect(salida()).toBe('AAA|BBB');
    expect(opcion('AAA').getAttribute('aria-checked')).toBe('true');
    expect(opcion('AA').getAttribute('aria-checked')).toBe('false');
    tocar(opcion('AAA'));
    expect(salida()).toBe('BBB');
    const quitar = [...contenedor.querySelectorAll('button')].find(
      (b) => b.textContent === 'Quitar todas',
    )!;
    tocar(quitar);
    expect(salida()).toBe('');
  });
});
