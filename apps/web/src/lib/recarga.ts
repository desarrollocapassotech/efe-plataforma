/**
 * Recuperación tras publicar una versión nueva de la web.
 *
 * Cada publicación cambia el nombre de los archivos de cada pantalla (hash) y borra los
 * anteriores. Una pestaña abierta desde antes sigue pidiendo los viejos y el import falla
 * ("Failed to fetch dynamically imported module"). La salida es recargar: el index nuevo
 * apunta a los archivos nuevos. Se recarga una sola vez por ventana de tiempo para no
 * entrar en bucle si el problema es otro (sin conexión, archivo roto).
 */

const CLAVE = 'efe:recarga-por-version';
/** Si ya se recargó hace menos que esto, no se vuelve a intentar sola. */
const VENTANA_MS = 30_000;

const PATRONES = [
  /failed to fetch dynamically imported module/i, // Chrome, Edge
  /error loading dynamically imported module/i, // Firefox
  /importing a module script failed/i, // Safari
  /no se pudo obtener el m[oó]dulo importado/i, // Chrome en español
  /not a valid javascript mime type/i, // el hosting devolvió index.html en lugar del .js
  /unable to preload css/i, // vite:preloadError de una hoja de estilos
];

/** Si el error es de un archivo de la app que no se pudo bajar (versión vieja o red). */
export function esErrorDeCarga(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof Error && error.name === 'ChunkLoadError') return true;
  let texto = '';
  if (typeof error === 'string') texto = error;
  else if (typeof error === 'object' && 'message' in error) {
    texto = String((error as { message: unknown }).message);
  }
  return PATRONES.some((p) => p.test(texto));
}

function leerUltima(): number {
  try {
    return Number(sessionStorage.getItem(CLAVE)) || 0;
  } catch {
    return 0;
  }
}

/**
 * Recarga la página si no se recargó por esto hace poco. Devuelve true si va a recargar
 * (quien llama puede mostrar la pantalla de carga) y false si ya se intentó (mostrar error).
 */
export function recargarUnaVez(): boolean {
  const ahora = Date.now();
  if (ahora - leerUltima() < VENTANA_MS) return false;
  try {
    sessionStorage.setItem(CLAVE, String(ahora));
  } catch {
    // Sin sessionStorage (modo privado estricto) no hay cómo evitar el bucle: no recargar.
    return false;
  }
  window.location.reload();
  return true;
}

/** Escucha los errores de precarga de Vite y recarga en lugar de romper la pantalla. */
export function recargarAnteVersionVieja(): void {
  window.addEventListener('vite:preloadError', (evento) => {
    if (recargarUnaVez()) evento.preventDefault();
  });
}
