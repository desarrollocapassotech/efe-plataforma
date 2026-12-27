import type { ConfigService } from '../../../config/config.service';
import { FuentePreciosDePrueba, type FuentePreciosON, SinFuentePrecios } from './fuente-precios';
import { FuentePreciosIOL } from './iol';

/** Fuente de la actualización automática según PRECIOS_ON_FUENTE (sin definir: ninguna). */
export function crearFuentePrecios(config: ConfigService): FuentePreciosON {
  if (config.esTest) return new FuentePreciosDePrueba();
  if (config.get('PRECIOS_ON_FUENTE') === 'iol') return new FuentePreciosIOL();
  return new SinFuentePrecios();
}
