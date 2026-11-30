import type { CodigoIndicador } from '@efe/shared/indicadores';

/** Un dato listo para guardar: upsert por (codigo, fecha). */
export interface ValorIndicador {
  codigo: CodigoIndicador;
  /** Fecha a la que corresponde el dato (YYYY-MM-DD). IPC: primer día del mes. */
  fecha: string;
  /** Decimal con hasta 6 decimales. */
  valor: string;
  fuente: string;
  urlFuente: string | null;
}

/**
 * Una fuente externa de indicadores (ARCHITECTURE §7). Cada adaptador valida la respuesta
 * con zod: si el formato cambia, falla de forma explícita y se conserva el último valor.
 */
export interface ProveedorIndicadores {
  readonly nombre: string;
  obtener(): Promise<ValorIndicador[]>;
}

export class ErrorProveedor extends Error {
  constructor(
    readonly proveedor: string,
    mensaje: string,
  ) {
    super(`${proveedor}: ${mensaje}`);
    this.name = 'ErrorProveedor';
  }
}
