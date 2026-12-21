import { useEffect, useLayoutEffect, useRef } from 'react';

/** Cuánto espera el texto libre desde la última tecla antes de filtrar. */
export const ESPERA_TEXTO_MS = 350;

const iguales = <T>(a: T, b: T): boolean => {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof T>;
  return [...claves].every((k) => Object.is(a[k], b[k]));
};

/**
 * Regla de todo EFE: los filtros no tienen botón "Buscar", se aplican solos.
 * Lo que se elige de una lista (selects, fechas, cliente) se aplica al toque;
 * lo que se escribe (`camposTexto`) espera a que se deje de tipear.
 *
 * Mantiene el par borrador/aplicado de cada pantalla: el borrador es lo que
 * se ve en el formulario y el aplicado es lo que filtra. Quien quita un filtro
 * cambia los dos, así que no hay nada que sincronizar. Al desmontarse (por
 * ejemplo, al cerrar el panel de filtros) aplica lo que quedó pendiente.
 */
export function useAplicarSolo<T>(
  borrador: T,
  aplicado: T,
  aplicar: (filtros: NoInfer<T>) => void,
  camposTexto: readonly NoInfer<keyof T>[] = [],
  espera = ESPERA_TEXTO_MS,
): void {
  const aplicarRef = useRef(aplicar);
  const camposRef = useRef(camposTexto);
  useLayoutEffect(() => {
    aplicarRef.current = aplicar;
    camposRef.current = camposTexto;
  });

  useEffect(() => {
    if (iguales(borrador, aplicado)) return;
    const campos = camposRef.current;
    const soloTexto =
      campos.length > 0 &&
      typeof borrador === 'object' &&
      borrador !== null &&
      aplicado !== null &&
      typeof aplicado === 'object' &&
      ([...Object.keys(borrador), ...Object.keys(aplicado)] as (keyof T)[]).every(
        (k) => campos.includes(k) || Object.is(borrador[k], aplicado[k]),
      );
    if (!soloTexto) {
      aplicarRef.current(borrador);
      return;
    }
    const t = setTimeout(() => aplicarRef.current(borrador), espera);
    return () => clearTimeout(t);
  }, [borrador, aplicado, espera]);

  // Si el panel se cierra mientras el texto espera, lo escrito no se pierde.
  const ultimoRef = useRef({ borrador, aplicado });
  useLayoutEffect(() => {
    ultimoRef.current = { borrador, aplicado };
  });
  useEffect(
    () => () => {
      const { borrador: b, aplicado: a } = ultimoRef.current;
      if (!iguales(b, a)) aplicarRef.current(b);
    },
    [],
  );
}
