import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

// El cartelito que aparece al pasar el mouse (o al llegar con el teclado), igual en todo el admin
// (mismo patrón que Faktia). Hay uno solo, montado en App: cualquier elemento lo muestra con
// `data-tooltip="Texto"`, sin componentes extra. Los botones que son solo un ícono muestran su
// aria-label. Con el dedo no hay "pasar por encima": solo los elementos con `data-tooltip-toque`
// lo muestran al tocarlos (por ejemplo, las marcas Revisar y Monitor).

/** Cuánto hay que quedarse quieto para que aparezca. Al pasar de uno a otro, aparece enseguida. */
const ESPERA_MS = 400;
const SEGUIDO_MS = 300;
const SEPARACION = 8;
/** De algo más ancho (una fila de tabla) no se centra: aparece donde está el mouse. */
const ANCHO_GRANDE = 320;
/** Al tocarlo con el dedo queda visible este tiempo. */
const TOQUE_MS = 4000;

type Cartel = { ancla: HTMLElement; texto: string; mouseX: number | null };

/** Botón o link que es solo un ícono: su nombre está en aria-label. */
function soloIcono(el: HTMLElement): string | null {
  if (!el.matches('button, a, [role="button"]')) return null;
  const etiqueta = el.getAttribute('aria-label');
  if (!etiqueta || (el.textContent ?? '').trim()) return null;
  return etiqueta;
}

/** El elemento más cercano con algo para mostrar, desde donde está el mouse hacia afuera. */
function buscar(desde: EventTarget | null): { ancla: HTMLElement; texto: string } | null {
  for (
    let el = desde instanceof Element ? desde : null;
    el && el !== document.body;
    el = el.parentElement
  ) {
    if (!(el instanceof HTMLElement)) continue;
    const propio = el.dataset.tooltip ?? soloIcono(el);
    if (propio) return { ancla: el, texto: propio };
  }
  return null;
}

export function AyudaGlobal() {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [cartel, setCartel] = useState<Cartel | null>(null);

  useEffect(() => {
    let actual: HTMLElement | null = null;
    let mouseX = 0;
    let espera = 0;
    let visible = false;
    let ocultadoEn = 0;

    const ocultar = () => {
      window.clearTimeout(espera);
      if (visible) ocultadoEn = performance.now();
      visible = false;
      setCartel(null);
    };
    const mostrar = (ancla: HTMLElement, texto: string, conMouse: boolean) => {
      if (!ancla.isConnected) return;
      visible = true;
      setCartel({ ancla, texto, mouseX: conMouse ? mouseX : null });
    };
    const entrar = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mouseX = e.clientX;
      const hallado = buscar(e.target);
      if (hallado?.ancla === actual) return;
      const seguido = visible || performance.now() - ocultadoEn < SEGUIDO_MS;
      ocultar();
      actual = hallado?.ancla ?? null;
      if (hallado) {
        espera = window.setTimeout(
          () => mostrar(hallado.ancla, hallado.texto, true),
          seguido ? 60 : ESPERA_MS,
        );
      }
    };
    const mover = (e: PointerEvent) => {
      mouseX = e.clientX;
    };
    const salir = () => {
      ocultar();
      actual = null;
    };
    const presionar = (e: PointerEvent) => {
      ocultar();
      if (e.pointerType !== 'touch') return;
      const hallado = buscar(e.target);
      if (!hallado?.ancla.hasAttribute('data-tooltip-toque')) return;
      mostrar(hallado.ancla, hallado.texto, false);
      espera = window.setTimeout(ocultar, TOQUE_MS);
    };
    const enfocar = (e: FocusEvent) => {
      const el = e.target;
      // Solo al llegar con el teclado, y no en los campos: estorbaría al escribir.
      if (
        !(el instanceof HTMLElement) ||
        !el.matches(':focus-visible:not(input, select, textarea, [contenteditable])')
      ) {
        return;
      }
      const hallado = buscar(el);
      if (!hallado || hallado.ancla !== el) return;
      ocultar();
      mostrar(hallado.ancla, hallado.texto, false);
    };

    const raiz = document.documentElement;
    document.addEventListener('pointerover', entrar);
    document.addEventListener('pointermove', mover);
    raiz.addEventListener('pointerleave', salir);
    document.addEventListener('focusin', enfocar);
    document.addEventListener('focusout', ocultar);
    document.addEventListener('pointerdown', presionar, true);
    document.addEventListener('keydown', ocultar, true);
    window.addEventListener('scroll', ocultar, true);
    window.addEventListener('resize', ocultar);
    window.addEventListener('blur', salir);
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener('pointerover', entrar);
      document.removeEventListener('pointermove', mover);
      raiz.removeEventListener('pointerleave', salir);
      document.removeEventListener('focusin', enfocar);
      document.removeEventListener('focusout', ocultar);
      document.removeEventListener('pointerdown', presionar, true);
      document.removeEventListener('keydown', ocultar, true);
      window.removeEventListener('scroll', ocultar, true);
      window.removeEventListener('resize', ocultar);
      window.removeEventListener('blur', salir);
    };
  }, []);

  // Arriba del elemento; si no entra, abajo. Nunca se sale de la pantalla.
  useLayoutEffect(() => {
    const caja = ref.current;
    if (!cartel || !caja) return;
    const { ancla, texto, mouseX } = cartel;
    const a = ancla.getBoundingClientRect();
    const ancho = caja.offsetWidth;
    const alto = caja.offsetHeight;
    const centro = mouseX !== null && a.width > ANCHO_GRANDE ? mouseX : a.left + a.width / 2;
    const x = centro - ancho / 2;
    let y = a.top - alto - SEPARACION;
    if (y < SEPARACION) y = a.bottom + SEPARACION;
    const maxX = document.documentElement.clientWidth - ancho - SEPARACION;
    caja.style.left = `${Math.round(Math.max(SEPARACION, Math.min(x, maxX)))}px`;
    caja.style.top = `${Math.round(Math.max(SEPARACION, Math.min(y, window.innerHeight - alto - SEPARACION)))}px`;
    // Para lectores de pantalla, solo si dice algo que el elemento no dice ya.
    if (
      ancla.hasAttribute('aria-describedby') ||
      texto === ancla.getAttribute('aria-label') ||
      texto === ancla.textContent?.trim()
    ) {
      return;
    }
    ancla.setAttribute('aria-describedby', id);
    return () => ancla.removeAttribute('aria-describedby');
  }, [cartel, id]);

  if (!cartel) return null;
  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="pointer-events-none fixed left-0 top-0 z-[500] w-max max-w-72 break-words rounded-md bg-foreground px-2.5 py-1.5 text-[13px] font-medium leading-snug text-background shadow-md duration-100 animate-in fade-in-0"
    >
      {cartel.texto}
    </div>
  );
}
