import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esErrorDeCarga, recargarUnaVez } from './recarga';

describe('esErrorDeCarga', () => {
  it('reconoce los mensajes de los navegadores', () => {
    for (const mensaje of [
      'Failed to fetch dynamically imported module: https://x/assets/A-1.js',
      'error loading dynamically imported module: https://x/assets/A-1.js',
      'Importing a module script failed.',
      'No se pudo obtener el módulo importado dinámicamente: https://x/assets/A-1.js',
      "Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of 'text/html'. Strict MIME type checking is enforced for module scripts per HTML spec. 'text/html' is not a valid JavaScript MIME type.",
    ]) {
      expect(esErrorDeCarga(new TypeError(mensaje))).toBe(true);
    }
  });

  it('no confunde otros errores', () => {
    expect(esErrorDeCarga(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(esErrorDeCarga(undefined)).toBe(false);
    expect(esErrorDeCarga({ status: 404 })).toBe(false);
  });
});

describe('recargarUnaVez', () => {
  const reload = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    vi.stubGlobal('location', { ...window.location, reload });
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    reload.mockReset();
  });

  it('recarga la primera vez y no vuelve a hacerlo enseguida', () => {
    expect(recargarUnaVez()).toBe(true);
    expect(recargarUnaVez()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('vuelve a recargar si pasó un rato', () => {
    expect(recargarUnaVez()).toBe(true);
    vi.advanceTimersByTime(31_000);
    expect(recargarUnaVez()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
