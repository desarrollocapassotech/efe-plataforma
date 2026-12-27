import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../common/errors/app.exception';
import type { ConfigService } from '../../../config/config.service';

/** Precio de una especie por cada 100 VN, como string con punto decimal. */
export interface CotizacionEspecie {
  /** Ticker de la especie tal como cotiza (YMCXD para la ON YMCXO en dólares MEP). */
  especie: string;
  precio: string;
}

/**
 * De dónde salen los precios de la actualización automática. Hoy no hay ninguna conectada:
 * la elección (API de un broker, BYMA con contrato, etc.) es de EFE. Para sumar una, se crea
 * una clase que extienda esta y se elige en `crearFuentePrecios`.
 */
export abstract class FuentePreciosON {
  /** Nombre que se muestra y se guarda como fuente del precio. null: no hay fuente conectada. */
  abstract readonly nombre: string | null;
  abstract obtener(): Promise<CotizacionEspecie[]>;
}

export const fuenteNoConfigurada = () =>
  new AppException(
    'FUENTE_PRECIOS_NO_CONFIGURADA',
    'No hay una fuente automática de precios conectada',
    HttpStatus.CONFLICT,
  );

class SinFuentePrecios extends FuentePreciosON {
  readonly nombre = null;

  obtener(): Promise<CotizacionEspecie[]> {
    return Promise.reject(fuenteNoConfigurada());
  }
}

/** SOLO tests: devuelve lo que se le cargue, o falla con el error cargado. */
export class FuentePreciosDePrueba extends FuentePreciosON {
  readonly nombre = 'Fuente de prueba';
  cotizaciones: CotizacionEspecie[] = [];
  error: Error | null = null;

  obtener(): Promise<CotizacionEspecie[]> {
    if (this.error) return Promise.reject(this.error);
    return Promise.resolve(this.cotizaciones);
  }

  limpiar(): void {
    this.cotizaciones = [];
    this.error = null;
  }
}

export function crearFuentePrecios(config: ConfigService): FuentePreciosON {
  if (config.esTest) return new FuentePreciosDePrueba();
  return new SinFuentePrecios();
}
