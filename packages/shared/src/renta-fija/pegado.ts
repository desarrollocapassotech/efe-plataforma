import Decimal from 'decimal.js';

/**
 * Lectura de una tabla de cotizaciones de ON copiada a mano de IOL o Portfolio Personal
 * (seleccionar todo, copiar, pegar en el admin). No hay robot ni API: es texto que pega Flor.
 *
 * Cómo lee:
 * - Busca en cada renglón una palabra que sea el ticker de una ON de la lista de EFE.
 * - Toma como precio el primer número con decimales que aparece después del ticker (la columna
 *   "Último" en las dos páginas), en el mismo renglón o en los siguientes si la página partió
 *   la fila. Saltea nombres, cantidades enteras, porcentajes, fechas, horas y "48hs".
 * - Acepta "1.234,56", "98,5" y "98.50". Un guion en esa celda o un cero es "sin precio".
 * - Las ON en dólares se buscan por su especie en dólares MEP (termina en D): YMCXO → YMCXD.
 *   Así no se toma por error el precio en pesos de la misma ON.
 * - Las dólar linked no se leen: su precio se carga en dólares, y la tabla trae pesos.
 * - El monto operado se toma de la columna "Monto Operado" cuando su encabezado está en un
 *   renglón con tabulaciones (la tabla que baja "Traer de IOL"). Copiada a mano desde el
 *   navegador el encabezado viene partido en varios renglones y no se lee.
 */

export type MonedaPegado = 'USD' | 'DOLAR_LINKED' | 'ARS';

export interface ONParaPegado {
  id: string;
  ticker: string;
  monedaEmision: MonedaPegado;
}

export interface PrecioLeido {
  id: string;
  ticker: string;
  /** Especie con la que se encontró en el texto (YMCXD para la ON YMCXO). */
  especie: string;
  /** Precio por cada 100 VN, como string con punto decimal. */
  precio: string;
  /** El precio quedó lejos de lo habitual para una ON en dólares: revisarlo antes de guardar. */
  revisar: boolean;
  /**
   * Monto operado en el día, en la moneda de la especie, si la tabla trae esa columna con su
   * encabezado en un solo renglón (la que baja "Traer de IOL"). null si no se pudo leer.
   */
  montoOperado: string | null;
  /** Monto operado de la especie en pesos de la misma ON (YMCXO para YMCXD), si está. */
  montoOperadoPesos: string | null;
}

export interface ResultadoPegado {
  encontrados: PrecioLeido[];
  /** Aparecen en el texto pero sin precio (guion o cero): no operaron. */
  sinPrecio: string[];
  /** De la lista de EFE, no aparecen en el texto. */
  noEncontrados: string[];
  /** Dólar linked: se cargan a mano, uno por uno. */
  aMano: string[];
}

/** Especies con las que se busca una ON en la tabla pegada. */
export function especiesDeON(on: ONParaPegado): string[] {
  const ticker = on.ticker.toUpperCase();
  if (on.monedaEmision !== 'USD') return [ticker];
  if (ticker.endsWith('D')) return [ticker];
  if (ticker.endsWith('O')) return [`${ticker.slice(0, -1)}D`];
  return [ticker];
}

/**
 * Número en formato argentino o con punto decimal. Devuelve null si no es un número.
 * "1.234,56" → "1234.56"; "98,5" → "98.5"; "98.50" → "98.50"; "1.234" → "1234".
 */
export function leerNumero(token: string): string | null {
  const t = token.trim().replace(/^(US\$|U\$S|\$)/i, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$|^\d+\.\d+$/.test(t)) return null;
  if (t.includes(',')) return t.replace(/\./g, '').replace(',', '.');
  // Solo puntos: si cada grupo después del primero tiene 3 cifras, son separadores de miles.
  const grupos = t.split('.');
  if (grupos.length > 1 && grupos.slice(1).every((g) => g.length === 3)) return grupos.join('');
  return t;
}

const ES_GUION = /^[-–—]$/;

/**
 * Celdas de un renglón. Una tabla copiada de una página trae las columnas separadas por
 * tabulación; si no hay tabulaciones, cada palabra es una celda.
 */
const celdas = (renglon: string) =>
  (renglon.includes('\t') ? renglon.split('\t') : renglon.split(/ +/))
    .map((c) => c.trim())
    .filter(Boolean);

/**
 * Lo que dice una celda como precio: un número con decimales (los precios siempre los traen),
 * null para "sin precio" (un guion que ocupa la celda entera, o cero) o undefined si la celda
 * no es un precio (nombres, cantidades enteras, porcentajes, fechas, horas, "48hs").
 */
function precioDeCelda(celda: string, guionEsPrecio: boolean): string | null | undefined {
  if (ES_GUION.test(celda)) return guionEsPrecio ? null : undefined;
  if (/[A-Za-zÁÉÍÓÚáéíóúñÑ%/:]/.test(celda.replace(/^(US\$|U\$S|\$)/i, ''))) return undefined;
  const n = leerNumero(celda);
  if (n === null || !n.includes('.')) return undefined;
  return new Decimal(n).gt(0) ? n : null;
}

function primerPrecio(cs: string[], guionEsPrecio: boolean): string | null | undefined {
  for (const c of cs) {
    const p = precioDeCelda(c, guionEsPrecio);
    if (p !== undefined) return p;
  }
  return undefined;
}

export function leerPreciosPegados(texto: string, ons: readonly ONParaPegado[]): ResultadoPegado {
  const porEspecie = new Map<string, ONParaPegado>();
  const aMano: string[] = [];
  for (const on of ons) {
    if (on.monedaEmision === 'DOLAR_LINKED') {
      aMano.push(on.ticker);
      continue;
    }
    for (const especie of especiesDeON(on)) porEspecie.set(especie, on);
  }

  const renglones = texto.split(/\r?\n/).map((r) => ({ conTabs: r.includes('\t'), cs: celdas(r) }));
  const especieDe = (celda: string) => {
    const primera = celda.split(/\s+/)[0]!.toUpperCase();
    return porEspecie.has(primera) ? primera : null;
  };
  const vistos = new Map<
    string,
    { especie: string; precio: string | null; montoOperado: string | null }
  >();

  // Columna del monto operado, contada sobre las celdas separadas por tabulación.
  const crudas = texto.split(/\r?\n/).map((r) => r.split('\t').map((c) => c.trim()));
  let columnaMonto = -1;
  const montoDeEspecie = new Map<string, string | null>();

  renglones.forEach(({ conTabs, cs }, i) => {
    if (conTabs && columnaMonto !== -1) {
      // Monto de cada renglón, por su primera palabra, para buscar la especie en pesos.
      const primera = crudas[i]![0]?.split(/\s+/)[0]?.toUpperCase();
      const celda = crudas[i]![columnaMonto];
      if (primera && celda !== undefined && !montoDeEspecie.has(primera)) {
        const n = leerNumero(celda);
        montoDeEspecie.set(primera, n ?? (celda === '-' ? '0' : null));
      }
    }
    if (conTabs && columnaMonto === -1) {
      const j = crudas[i]!.findIndex((c) => /^monto\s+operado$/i.test(c));
      if (j !== -1) {
        columnaMonto = j;
        return;
      }
    }
    const indice = cs.findIndex((c) => especieDe(c) !== null);
    if (indice === -1) return;
    const especie = especieDe(cs[indice]!)!;
    const on = porEspecie.get(especie)!;
    if (vistos.has(on.id)) return; // Si aparece dos veces, vale la primera.

    // Un guion cuenta como "sin precio" solo si ocupa una celda entera (tabla con tabulaciones).
    let precio = primerPrecio(cs.slice(indice + 1), conTabs);
    // La página partió la fila: buscar en los renglones siguientes, hasta otro ticker de la lista.
    for (let j = i + 1; precio === undefined && j < renglones.length && j <= i + 8; j++) {
      const siguiente = renglones[j]!;
      if (siguiente.cs.some((c) => especieDe(c) !== null)) break;
      precio = primerPrecio(siguiente.cs, siguiente.conTabs || siguiente.cs.length === 1);
    }
    let montoOperado: string | null = null;
    if (conTabs && columnaMonto !== -1) {
      const celda = crudas[i]![columnaMonto];
      const n = celda === undefined ? null : leerNumero(celda);
      montoOperado = n === null ? (celda === '-' ? '0' : null) : n;
    }
    vistos.set(on.id, { especie, precio: precio ?? null, montoOperado });
  });

  const encontrados: PrecioLeido[] = [];
  const sinPrecio: string[] = [];
  const noEncontrados: string[] = [];
  for (const on of ons) {
    if (on.monedaEmision === 'DOLAR_LINKED') continue;
    const visto = vistos.get(on.id);
    if (!visto) noEncontrados.push(on.ticker);
    else if (visto.precio === null) sinPrecio.push(on.ticker);
    else {
      const p = new Decimal(visto.precio);
      encontrados.push({
        id: on.id,
        ticker: on.ticker,
        especie: visto.especie,
        precio: visto.precio,
        revisar: on.monedaEmision === 'USD' && (p.lt(20) || p.gt(300)),
        montoOperado: visto.montoOperado,
        montoOperadoPesos:
          on.monedaEmision === 'ARS'
            ? visto.montoOperado
            : (montoDeEspecie.get(on.ticker.toUpperCase()) ?? null),
      });
    }
  }
  return { encontrados, sinPrecio, noEncontrados, aMano };
}
