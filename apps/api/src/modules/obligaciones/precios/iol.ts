import { HttpStatus } from '@nestjs/common';
import { leerNumero } from '@efe/shared/renta-fija';
import { AppException } from '../../../common/errors/app.exception';
import { type CotizacionEspecie, FuentePreciosON } from './fuente-precios';

/**
 * Tabla pública de cotizaciones de obligaciones negociables de IOL (sin login). Es la misma
 * tabla que Flor copia y pega en el admin; acá la trae el servidor. Pedido de Elías del 27/12:
 * usarla como ayuda a la carga manual. IOL actualiza la tabla cada 20 minutos.
 */
export const URL_TABLA_IOL =
  'https://iol.invertironline.com/mercado/cotizaciones/argentina/obligaciones-negociables/todos';
export const NOMBRE_FUENTE_IOL = 'IOL (tabla pública)';

const ENTIDADES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
  Aacute: 'Á',
  Eacute: 'É',
  Iacute: 'Í',
  Oacute: 'Ó',
  Uacute: 'Ú',
  Ntilde: 'Ñ',
};

const decodificar = (texto: string) =>
  texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (todo, e: string) => {
    if (e[0] === '#') {
      const n = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : todo;
    }
    return ENTIDADES[e] ?? todo;
  });

const textoDeCelda = (html: string) =>
  decodificar(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Renglones de las tablas de una página HTML, cada uno con el texto de sus celdas. Sin
 * dependencias: alcanza con las etiquetas tr, td y th (la tabla de IOL viene armada del
 * servidor, sin JavaScript).
 */
export function filasDeTablas(html: string): string[][] {
  const filas: string[][] = [];
  const limpio = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const tr of limpio.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const celdas = [...tr[1]!.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) =>
      textoDeCelda(c[1]!),
    );
    if (celdas.some(Boolean)) filas.push(celdas);
  }
  return filas;
}

/** La tabla como texto, una fila por renglón y las celdas separadas por tabulación (como al copiar). */
export const textoDeFilas = (filas: string[][]) => filas.map((f) => f.join('\t')).join('\n');

/** Número de la tabla de IOL como monto: "39.430,52" → "39430.52"; un guion es cero. */
function montoDeCelda(celda: string | undefined): string | null {
  if (celda === undefined) return null;
  if (/^[-–—]$/.test(celda.trim())) return '0';
  const n = leerNumero(celda);
  if (n === null) return null;
  // Se guarda con 2 decimales como mucho.
  const [entero, dec = ''] = n.split('.');
  return dec ? `${entero}.${dec.slice(0, 2)}` : entero!;
}

/**
 * Especie (primera palabra de la primera celda), "Último Operado" (segunda celda) y, si el
 * encabezado la trae, la columna "Monto Operado".
 */
export function cotizacionesDeFilas(filas: string[][]): CotizacionEspecie[] {
  const cotizaciones: CotizacionEspecie[] = [];
  let columnaMonto = -1;
  for (const f of filas) {
    const j = f.findIndex((c) => /^monto\s+operado$/i.test(c));
    if (j !== -1) {
      columnaMonto = j;
      continue;
    }
    const especie = f[0]?.split(' ')[0]?.toUpperCase() ?? '';
    if (!/^[A-Z0-9]{3,10}$/.test(especie)) continue;
    const precio = leerNumero(f[1] ?? '');
    if (precio === null || !precio.includes('.') || Number(precio) <= 0) continue;
    const montoOperado = columnaMonto === -1 ? null : montoDeCelda(f[columnaMonto]);
    cotizaciones.push({ especie, precio, montoOperado });
  }
  return cotizaciones;
}

/** Baja la página de IOL. Falla con un error claro si IOL no responde o cambió la página. */
export async function traerFilasIOL(hacerFetch: typeof fetch = fetch): Promise<string[][]> {
  let r: Response;
  try {
    r = await hacerFetch(URL_TABLA_IOL, {
      headers: {
        Accept: 'text/html',
        'Accept-Language': 'es-AR,es;q=0.9',
        'User-Agent': 'Mozilla/5.0 (compatible; efe-plataforma)',
      },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw new AppException(
      'IOL_NO_RESPONDE',
      `No se pudo leer la tabla de IOL: ${(error as Error).message}`,
      HttpStatus.BAD_GATEWAY,
    );
  }
  if (!r.ok) {
    throw new AppException(
      'IOL_NO_RESPONDE',
      `IOL respondió ${r.status} al pedir la tabla de ONs`,
      HttpStatus.BAD_GATEWAY,
    );
  }
  const filas = filasDeTablas(await r.text());
  if (cotizacionesDeFilas(filas).length === 0) {
    throw new AppException(
      'IOL_SIN_TABLA',
      'La página de IOL no trajo la tabla de cotizaciones (puede haber cambiado)',
      HttpStatus.BAD_GATEWAY,
    );
  }
  return filas;
}

/** Fuente automática con la tabla pública de IOL (la que usa hoy el job `precios-ons`). */
export class FuentePreciosIOL extends FuentePreciosON {
  readonly nombre = NOMBRE_FUENTE_IOL;

  constructor(private readonly hacerFetch: typeof fetch = fetch) {
    super();
  }

  async obtener(): Promise<CotizacionEspecie[]> {
    return cotizacionesDeFilas(await traerFilasIOL(this.hacerFetch));
  }
}
