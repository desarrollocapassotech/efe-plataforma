import { hoy, ZONA_HORARIA_AR } from '@efe/shared/fechas';
import { type CodigoIndicador, valorIndicador } from '@efe/shared/indicadores';
import { z } from 'zod';
import { obtenerJson } from './http';
import { ErrorProveedor, type ProveedorIndicadores, type ValorIndicador } from './tipos';

export const URL_DOLARAPI = 'https://dolarapi.com/v1/dolares';
/** Atribución que piden los términos de DolarApi (docs/uso.md): citar la fuente. */
export const FUENTE_DOLARAPI = 'DolarApi (dolarhoy.com)';

const CotizacionSchema = z.object({
  casa: z.string(),
  compra: z.number().nullable(),
  venta: z.number(),
  fechaActualizacion: z.iso.datetime({ offset: true }),
});
const RespuestaSchema = z.array(CotizacionSchema);

/** casa de DolarApi → códigos propios. */
const CASAS: Record<string, { compra: CodigoIndicador; venta: CodigoIndicador }> = {
  oficial: { compra: 'DOLAR_OFICIAL_COMPRA', venta: 'DOLAR_OFICIAL_VENTA' },
  bolsa: { compra: 'DOLAR_MEP_COMPRA', venta: 'DOLAR_MEP_VENTA' },
  contadoconliqui: { compra: 'DOLAR_CCL_COMPRA', venta: 'DOLAR_CCL_VENTA' },
};

/**
 * Dólar oficial, MEP (bolsa) y CCL desde DolarApi, en un solo request a /v1/dolares.
 * La fuente pide no consultar más de una vez cada 3 horas por serie (cron del job).
 * La fecha del dato es el día en Argentina de `fechaActualizacion`.
 */
export class DolarApiProveedor implements ProveedorIndicadores {
  readonly nombre = 'DolarApi';

  async obtener(): Promise<ValorIndicador[]> {
    const cotizaciones = await obtenerJson(this.nombre, URL_DOLARAPI, RespuestaSchema);
    const valores: ValorIndicador[] = [];
    for (const [casa, codigos] of Object.entries(CASAS)) {
      const c = cotizaciones.find((x) => x.casa === casa);
      if (!c) throw new ErrorProveedor(this.nombre, `falta la cotización "${casa}"`);
      const fecha = hoy(ZONA_HORARIA_AR, new Date(c.fechaActualizacion));
      const base = { fecha, fuente: FUENTE_DOLARAPI, urlFuente: 'https://dolarapi.com' };
      valores.push({ ...base, codigo: codigos.venta, valor: valorIndicador(c.venta) });
      if (c.compra != null)
        valores.push({ ...base, codigo: codigos.compra, valor: valorIndicador(c.compra) });
    }
    return valores;
  }
}
