import type { Movimiento, TipoMovimiento } from '@efe/shared/schemas';
import { createContext, useContext } from 'react';
import type { CompraExistente } from '@/features/tarjetas/components/FormularioCompra';

/**
 * Lo que ya se cargó en el panel. Viaja al cambiar entre "Efectivo o débito" y "Tarjeta de
 * crédito" para que no haya que cargar todo de nuevo.
 */
export interface BorradorCarga {
  monto: string;
  categoriaId: string | null;
  fecha: string;
  descripcion: string;
}

/** Qué abrir en el panel de carga. */
export type PedidoCarga =
  | { modo: 'nuevo'; tipo: TipoMovimiento; borrador?: BorradorCarga }
  | { modo: 'editar'; movimiento: Movimiento }
  | { modo: 'compra'; existente?: CompraExistente; borrador?: BorradorCarga };

export interface CargaRapida {
  abrir: (pedido: PedidoCarga) => void;
}

export const CargaRapidaContext = createContext<CargaRapida | null>(null);

/** Abre el panel de carga desde cualquier pantalla de la zona privada. */
export function useCargaRapida(): CargaRapida {
  const contexto = useContext(CargaRapidaContext);
  if (!contexto) throw new Error('useCargaRapida necesita CargaRapidaProvider');
  return contexto;
}
