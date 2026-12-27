import type { ConfigService } from '../../../config/config.service';
import { FuentePreciosDePrueba, type FuentePreciosON } from './fuente-precios';
import { FuentePreciosIOL } from './iol';

/**
 * Fuente de la actualización automática. Por ahora fija en el código (pedido de Elías del
 * 27/12): la tabla pública de IOL. El interruptor del admin decide si el job la usa.
 */
export function crearFuentePrecios(config: ConfigService): FuentePreciosON {
  if (config.esTest) return new FuentePreciosDePrueba();
  return new FuentePreciosIOL();
}
