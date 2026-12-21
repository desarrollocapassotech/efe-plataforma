import { act, useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESPERA_TEXTO_MS, useAplicarSolo } from './useAplicarSolo';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Filtros {
  texto: string;
  estado: string;
}
const VACIOS: Filtros = { texto: '', estado: 'todos' };

let contenedor: HTMLDivElement;
let root: Root;
const control: { cambiar: (f: Filtros) => void } = { cambiar: () => undefined };
const cambiar = (f: Filtros) => control.cambiar(f);
let aplicados: Filtros[];

function Prueba() {
  const [borrador, setBorrador] = useState(VACIOS);
  const [aplicado, setAplicado] = useState(VACIOS);
  useEffect(() => {
    control.cambiar = setBorrador;
  }, []);
  useAplicarSolo(
    borrador,
    aplicado,
    (f) => {
      aplicados.push(f);
      setAplicado(f);
    },
    ['texto'],
  );
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  aplicados = [];
  contenedor = document.createElement('div');
  root = createRoot(contenedor);
  act(() => root.render(<Prueba />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe('useAplicarSolo', () => {
  it('no aplica nada al montar', () => {
    expect(aplicados).toEqual([]);
  });

  it('aplica al toque lo que se elige de una lista', () => {
    act(() => cambiar({ texto: '', estado: 'publicadas' }));
    expect(aplicados).toEqual([{ texto: '', estado: 'publicadas' }]);
  });

  it('espera a que se deje de escribir y aplica una sola vez', () => {
    act(() => cambiar({ texto: 'y', estado: 'todos' }));
    act(() => cambiar({ texto: 'ym', estado: 'todos' }));
    act(() => vi.advanceTimersByTime(ESPERA_TEXTO_MS - 1));
    expect(aplicados).toEqual([]);
    act(() => vi.advanceTimersByTime(1));
    expect(aplicados).toEqual([{ texto: 'ym', estado: 'todos' }]);
  });

  it('si cambia una lista con texto pendiente, aplica todo junto al toque', () => {
    act(() => cambiar({ texto: 'ym', estado: 'todos' }));
    act(() => cambiar({ texto: 'ym', estado: 'revisar' }));
    expect(aplicados).toEqual([{ texto: 'ym', estado: 'revisar' }]);
  });
});

describe('useAplicarSolo al cerrar', () => {
  it('aplica el texto pendiente si se desmonta antes de tiempo', () => {
    act(() => cambiar({ texto: 'super', estado: 'todos' }));
    act(() => root.unmount());
    expect(aplicados).toEqual([{ texto: 'super', estado: 'todos' }]);
    root = createRoot(contenedor);
  });
});
