import { useMemo } from 'react';
import type { LeyON } from '@efe/shared/schemas';
import {
  ETIQUETAS_GRUPO_CALIFICACION,
  ETIQUETAS_GRUPO_LAMINA_MINIMA,
  GRUPOS_CALIFICACION,
  GRUPOS_LAMINA_MINIMA,
  type GrupoCalificacion,
  type GrupoLaminaMinima,
} from '@efe/shared/renta-fija';
import {
  BarraFiltros,
  FiltroOpciones,
  FiltroRango,
  FiltroTexto,
  SIN_RANGO,
  type Rango,
} from '@/components/filtros/BarraFiltros';

export type { Rango };

/**
 * Barra de filtros del listado de ONs del admin, como la de la captura de Elías (28/12/2026):
 * una fila de botones desplegables. Cada cambio se aplica al instante (sin botón Buscar).
 */

export type EstadoFiltroON =
  'publicadas' | 'borradores' | 'vencidas' | 'sinPrecio' | 'monitor' | 'revisar';

export interface FiltrosON {
  ticker: string;
  /** En los filtros de opciones se pueden tildar varias; vacío = sin filtro. */
  emisor: string[];
  sector: string[];
  ley: LeyON[];
  /** Grupos de calificación: AAA, AA, A, BBB, BB o menos, corto plazo. */
  calificacion: GrupoCalificacion[];
  /** Lámina mínima: 1, más de 1 hasta 1.000, o más de 1.000. */
  lamina: GrupoLaminaMinima[];
  interes: Rango;
  tir: Rango;
  paridad: Rango;
  /** Años de vencimiento, ej. 2027 a 2030. */
  vencimiento: Rango;
  estado: EstadoFiltroON[];
}

export const SIN_FILTROS_ON: FiltrosON = {
  ticker: '',
  emisor: [],
  sector: [],
  ley: [],
  calificacion: [],
  lamina: [],
  interes: SIN_RANGO,
  tir: SIN_RANGO,
  paridad: SIN_RANGO,
  vencimiento: SIN_RANGO,
  estado: [],
};

export const NOMBRE_ESTADO_ON: Record<EstadoFiltroON, string> = {
  publicadas: 'Publicadas',
  borradores: 'Borradores',
  vencidas: 'Vencidas',
  sinPrecio: 'Sin precio de hoy',
  monitor: 'En el monitor',
  revisar: 'Para revisar',
};

/** Solo hay ONs con ley argentina o de Nueva York (Elías, 29/12/2026). */
const LEYES_FILTRO: LeyON[] = ['ARGENTINA', 'NUEVA_YORK'];

const NOMBRE_LEY: Record<LeyON, string> = {
  ARGENTINA: 'Argentina',
  NUEVA_YORK: 'Nueva York',
  OTRA: 'Otra',
};

/** "8,5" o "8.5" → 8.5; vacío o inválido → null. Solo para filtrar, no es un monto. */
export const numeroDe = (texto: string): number | null => {
  const t = texto.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Si el valor entra en el rango (sin valor, no entra si el rango está puesto). */
export function enRango(valor: number | null, rango: Rango): boolean {
  const desde = numeroDe(rango.desde);
  const hasta = numeroDe(rango.hasta);
  if (desde === null && hasta === null) return true;
  if (valor === null) return false;
  return (desde === null || valor >= desde) && (hasta === null || valor <= hasta);
}

export function FiltrosTablaONs({
  filtros,
  onCambiar,
  emisores,
  sectores,
}: {
  filtros: FiltrosON;
  onCambiar: (f: FiltrosON) => void;
  emisores: string[];
  sectores: string[];
}) {
  const poner = <K extends keyof FiltrosON>(clave: K, valor: FiltrosON[K]) =>
    onCambiar({ ...filtros, [clave]: valor });
  const hayAlgo = useMemo(
    () => JSON.stringify(filtros) !== JSON.stringify(SIN_FILTROS_ON),
    [filtros],
  );

  return (
    <BarraFiltros hayFiltros={hayAlgo} onLimpiar={() => onCambiar(SIN_FILTROS_ON)}>
      <FiltroTexto
        etiqueta="Ticker"
        valor={filtros.ticker}
        onCambiar={(v) => poner('ticker', v)}
        placeholder="Ej.: YMCXO"
      />
      <FiltroOpciones
        etiqueta="Emisora"
        buscar
        valores={filtros.emisor}
        opciones={emisores.map((e) => ({ valor: e, nombre: e }))}
        onCambiar={(v) => poner('emisor', v as FiltrosON['emisor'])}
      />
      <FiltroOpciones
        etiqueta="Sector"
        valores={filtros.sector}
        opciones={sectores.map((x) => ({ valor: x, nombre: x }))}
        onCambiar={(v) => poner('sector', v as FiltrosON['sector'])}
        ancho="w-64"
      />
      <FiltroOpciones
        etiqueta="Legislación"
        valores={filtros.ley}
        opciones={LEYES_FILTRO.map((l) => ({
          valor: l,
          nombre: NOMBRE_LEY[l],
        }))}
        onCambiar={(v) => poner('ley', v as FiltrosON['ley'])}
        ancho="w-48"
      />
      <FiltroOpciones
        etiqueta="Calificación"
        valores={filtros.calificacion}
        opciones={GRUPOS_CALIFICACION.map((g) => ({
          valor: g,
          nombre: ETIQUETAS_GRUPO_CALIFICACION[g],
        }))}
        onCambiar={(v) => poner('calificacion', v as FiltrosON['calificacion'])}
        ancho="w-48"
      />
      <FiltroOpciones
        etiqueta="Lámina mínima"
        valores={filtros.lamina}
        opciones={GRUPOS_LAMINA_MINIMA.map((g) => ({
          valor: g,
          nombre: ETIQUETAS_GRUPO_LAMINA_MINIMA[g],
        }))}
        onCambiar={(v) => poner('lamina', v as FiltrosON['lamina'])}
        ancho="w-56"
      />
      <FiltroRango
        etiqueta="Interés"
        rango={filtros.interes}
        unidad="% anual"
        sufijo=" %"
        onCambiar={(r) => poner('interes', r)}
      />
      <FiltroRango
        etiqueta="TIR"
        rango={filtros.tir}
        unidad="%"
        sufijo=" %"
        onCambiar={(r) => poner('tir', r)}
      />
      <FiltroRango
        etiqueta="Paridad"
        rango={filtros.paridad}
        unidad="%"
        sufijo=" %"
        onCambiar={(r) => poner('paridad', r)}
        atajos={[
          { nombre: 'Baja', rango: { desde: '', hasta: '99,99' } },
          { nombre: 'A la par', rango: { desde: '100', hasta: '103' } },
          { nombre: 'Alta', rango: { desde: '103,01', hasta: '' } },
        ]}
      />
      <FiltroRango
        etiqueta="Vencimiento"
        rango={filtros.vencimiento}
        unidad="año"
        onCambiar={(r) => poner('vencimiento', r)}
      />
      <FiltroOpciones
        etiqueta="Estado"
        valores={filtros.estado}
        opciones={(Object.keys(NOMBRE_ESTADO_ON) as EstadoFiltroON[]).map((e) => ({
          valor: e,
          nombre: NOMBRE_ESTADO_ON[e],
        }))}
        onCambiar={(v) => poner('estado', v as EstadoFiltroON[])}
      />
    </BarraFiltros>
  );
}
