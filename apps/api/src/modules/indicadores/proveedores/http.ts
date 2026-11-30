import type { z } from 'zod';
import { ErrorProveedor } from './tipos';

const TIMEOUT_MS = 15_000;

/**
 * GET a una API externa con timeout y validación zod de la respuesta.
 * Sin datos del usuario ni de la empresa en el request (User-Agent genérico).
 */
export async function obtenerJson<T>(
  proveedor: string,
  url: string,
  schema: z.ZodType<T>,
): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'efe-plataforma-indicadores' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const motivo =
      error instanceof Error && error.name === 'TimeoutError'
        ? `sin respuesta en ${TIMEOUT_MS / 1000} s`
        : `no se pudo conectar (${error instanceof Error ? error.message : String(error)})`;
    throw new ErrorProveedor(proveedor, motivo);
  }
  if (!respuesta.ok) throw new ErrorProveedor(proveedor, `respondió HTTP ${respuesta.status}`);

  let cuerpo: unknown;
  try {
    cuerpo = await respuesta.json();
  } catch {
    throw new ErrorProveedor(proveedor, 'la respuesta no es JSON');
  }
  const resultado = schema.safeParse(cuerpo);
  if (!resultado.success) {
    const detalle = resultado.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.') || '(raíz)'}: ${i.message}`)
      .join('; ');
    throw new ErrorProveedor(proveedor, `cambió el formato de la respuesta (${detalle})`);
  }
  return resultado.data;
}
