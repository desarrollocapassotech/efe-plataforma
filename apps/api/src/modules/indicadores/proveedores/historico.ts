import { esFechaValida, hoy, sumarDias } from '@efe/shared/fechas';
import { type CodigoIndicador, valorIndicador } from '@efe/shared/indicadores';
import { z } from 'zod';
import { obtenerJson } from './http';
import type { ProveedorIndicadores, ValorIndicador } from './tipos';

const RespuestaSchema = z.array(
  z.object({
    fecha: z.string().refine(esFechaValida, 'fecha inválida'),
    compra: z.number().nullable(),
    venta: z.number(),
  }),
);

const CASAS: { casa: string; compra: CodigoIndicador; venta: CodigoIndicador }[] = [
  { casa: 'oficial', compra: 'DOLAR_OFICIAL_COMPRA', venta: 'DOLAR_OFICIAL_VENTA' },
  { casa: 'bolsa', compra: 'DOLAR_MEP_COMPRA', venta: 'DOLAR_MEP_VENTA' },
  { casa: 'contadoconliqui', compra: 'DOLAR_CCL_COMPRA', venta: 'DOLAR_CCL_VENTA' },
];

/**
 * Histórico de dólares (solo para la carga inicial): ArgentinaDatos, del mismo autor que
 * DolarApi. Trae la serie completa por casa y se filtran los últimos `dias` días.
 */
export class ArgentinaDatosHistoricoDolarProveedor implements ProveedorIndicadores {
  readonly nombre = 'ArgentinaDatos (histórico de dólares)';

  constructor(private readonly dias = 90) {}

  async obtener(): Promise<ValorIndicador[]> {
    const desde = sumarDias(hoy(), -this.dias);
    const valores: ValorIndicador[] = [];
    for (const { casa, compra, venta } of CASAS) {
      const url = `https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}`;
      const serie = await obtenerJson(this.nombre, url, RespuestaSchema);
      for (const d of serie.filter((x) => x.fecha >= desde)) {
        const base = {
          fecha: d.fecha,
          fuente: 'ArgentinaDatos',
          urlFuente: 'https://argentinadatos.com',
        };
        valores.push({ ...base, codigo: venta, valor: valorIndicador(d.venta) });
        if (d.compra != null)
          valores.push({ ...base, codigo: compra, valor: valorIndicador(d.compra) });
      }
    }
    return valores;
  }
}
