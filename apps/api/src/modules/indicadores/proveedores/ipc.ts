import { esFechaValida, periodoDe, sumarPeriodos } from '@efe/shared/fechas';
import { inflacionDesdeIndices, valorIndicador } from '@efe/shared/indicadores';
import { z } from 'zod';
import { obtenerJson } from './http';
import { ErrorProveedor, type ProveedorIndicadores, type ValorIndicador } from './tipos';

/** IPC nacional, nivel general, base dic-2016 = 100 (INDEC). Verificado el 27/11/2026. */
export const SERIE_IPC = '148.3_INIVELNAL_DICI_M_26';
export const FUENTE_SERIES = 'INDEC vía datos.gob.ar';
export const FUENTE_ARGENTINA_DATOS_IPC = 'ArgentinaDatos (INDEC)';

const fecha = z.string().refine(esFechaValida, 'fecha inválida');

const SeriesSchema = z.object({
  data: z.array(z.tuple([fecha, z.number().nullable()])).min(2),
});

/**
 * IPC mensual desde la API de Series de Tiempo (fuente oficial). Se pide el nivel del
 * índice y la variación se calcula con @efe/shared: el modo `percent_change` de la API
 * venía un mes atrasado respecto del nivel (verificado el 27/11/2026).
 * Valor en % (2.171792); fecha = primer día del mes (convención de Series de Tiempo).
 */
export class SeriesTiempoIpcProveedor implements ProveedorIndicadores {
  readonly nombre = 'Series de Tiempo (IPC)';

  /** @param meses cuántas variaciones mensuales traer (pide un nivel más). */
  constructor(private readonly meses = 12) {}

  async obtener(): Promise<ValorIndicador[]> {
    const url = `https://apis.datos.gob.ar/series/api/series/?ids=${SERIE_IPC}&last=${this.meses + 1}&format=json&metadata=none`;
    const { data } = await obtenerJson(this.nombre, url, SeriesSchema);
    const niveles = data.filter((d): d is [string, number] => d[1] !== null);

    const valores: ValorIndicador[] = [];
    for (let i = 1; i < niveles.length; i++) {
      const [fechaAnterior, anterior] = niveles[i - 1]!;
      const [fechaActual, actual] = niveles[i]!;
      // Solo meses consecutivos: si falta uno en la serie, no se inventa la variación.
      if (sumarPeriodos(periodoDe(fechaAnterior), 1) !== periodoDe(fechaActual)) continue;
      valores.push({
        codigo: 'IPC_MENSUAL',
        fecha: `${periodoDe(fechaActual)}-01`,
        valor: inflacionDesdeIndices(String(actual), String(anterior)),
        fuente: FUENTE_SERIES,
        urlFuente: `https://apis.datos.gob.ar/series/api/series/?ids=${SERIE_IPC}`,
      });
    }
    if (valores.length === 0)
      throw new ErrorProveedor(this.nombre, 'no hay meses consecutivos en la serie');
    return valores;
  }
}

const ArgentinaDatosIpcSchema = z.array(z.object({ fecha, valor: z.number() })).min(1);

/** Respaldo del IPC: ArgentinaDatos (valor en % con 1 decimal, fecha = último día del mes). */
export class ArgentinaDatosIpcProveedor implements ProveedorIndicadores {
  readonly nombre = 'ArgentinaDatos (IPC)';

  constructor(private readonly meses = 12) {}

  async obtener(): Promise<ValorIndicador[]> {
    const url = 'https://api.argentinadatos.com/v1/finanzas/indices/inflacion';
    const datos = await obtenerJson(this.nombre, url, ArgentinaDatosIpcSchema);
    return datos.slice(-this.meses).map((d) => ({
      codigo: 'IPC_MENSUAL' as const,
      fecha: `${periodoDe(d.fecha)}-01`,
      valor: valorIndicador(d.valor),
      fuente: FUENTE_ARGENTINA_DATOS_IPC,
      urlFuente: 'https://argentinadatos.com',
    }));
  }
}
