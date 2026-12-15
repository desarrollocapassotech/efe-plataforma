import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RichTextEditor, textoPlano } from './RichTextEditor';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom no implementa execCommand/queryCommandState
document.queryCommandState = () => false;

let contenedor: HTMLDivElement;
let root: Root;
const registro = { ultimoValor: '' };

const Prueba = ({ inicial = '' }: { inicial?: string }) => {
  const [valor, setValor] = useState(inicial);
  return (
    <RichTextEditor
      id="objectives"
      value={valor}
      onChange={(v) => {
        registro.ultimoValor = v;
        setValor(v);
      }}
      placeholder="Describí los objetivos"
    />
  );
};

const editor = () => contenedor.querySelector<HTMLDivElement>('#objectives')!;

const escribir = (html: string) =>
  act(() => {
    editor().innerHTML = html;
    editor().dispatchEvent(new Event('input', { bubbles: true }));
  });

// Cambiar de pestaña y volver: el navegador saca el foco y lo devuelve al mismo elemento.
const irYVolverDeLaPestana = () =>
  act(() => {
    editor().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    editor().dispatchEvent(new FocusEvent('blur'));
    editor().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    editor().dispatchEvent(new FocusEvent('focus'));
  });

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  root = createRoot(contenedor);
});

afterEach(() => {
  act(() => root.unmount());
  contenedor.remove();
});

describe('RichTextEditor', () => {
  it('conserva lo escrito al cambiar de pestaña y volver', () => {
    act(() => root.render(<Prueba />));
    escribir('<p>Comprar dólares</p>');
    irYVolverDeLaPestana();
    expect(editor().innerHTML).toBe('<p>Comprar dólares</p>');
    expect(registro.ultimoValor).toBe('<p>Comprar dólares</p>');
  });

  it('muestra el valor que llega después (cliente cargado por el listener)', () => {
    act(() => root.render(<Prueba inicial="<p>Retiro a los 60</p>" />));
    expect(editor().innerHTML).toBe('<p>Retiro a los 60</p>');
  });

  it('si se vacía, deja el editor vacío para que se vea el placeholder', () => {
    act(() => root.render(<Prueba inicial="<p>Algo</p>" />));
    escribir('<p><br></p>');
    expect(editor().innerHTML).toBe('');
    expect(registro.ultimoValor).toBe('');
    expect(editor().dataset.placeholder).toBe('Describí los objetivos');
  });

  it('textoPlano ignora etiquetas y espacios', () => {
    expect(textoPlano('<p>&nbsp;</p>')).toBe('');
    expect(textoPlano('<p><b>Hola</b></p>')).toBe('Hola');
  });
});
