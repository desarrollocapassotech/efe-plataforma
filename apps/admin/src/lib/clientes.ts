/**
 * Baja lógica de clientes: se marcan con `deshabilitadoEn` en vez de borrarse.
 * Así no se pierden sus facturas, mensajes, documentos ni actividades, y se pueden volver a habilitar.
 * La eliminación definitiva (desde la edición del cliente) está al final de este archivo.
 *
 * Dónde se excluyen los deshabilitados: listado de Clientes (por defecto, filtro "Estado"), "Nueva factura",
 * asignación y actualización de precio de planes, y la cartera del Dashboard. La facturación mensual se rige
 * por la suscripción (`hasta`), que se da de baja al deshabilitar.
 */
import type { Client } from '@/types';

export const clienteHabilitado = (c: Pick<Client, 'deshabilitadoEn'>): boolean =>
  !c.deshabilitadoEn;

/**
 * Eliminación definitiva (a diferencia de deshabilitar): qué se borra junto con el cliente.
 * Los mensajes son todos suyos. De los documentos (informes), se borran los que se compartieron solo con él;
 * de los compartidos con otros clientes (o con todos) solo se lo quita de la lista.
 * Las facturas no se tocan: viven en Faktia/ARCA y son comprobantes fiscales.
 */
export interface ImpactoEliminacion {
  mensajes: number;
  documentosQueSeBorran: number;
  documentosCompartidos: number;
}

export const impactoEliminacion = (
  clientId: string,
  messages: ReadonlyArray<{ clientId: string }>,
  documents: ReadonlyArray<{ visibility: 'all' | 'selected'; clientIds: string[] }>,
): ImpactoEliminacion => {
  let documentosQueSeBorran = 0;
  let documentosCompartidos = 0;
  for (const d of documents) {
    if (!d.clientIds.includes(clientId)) continue;
    if (documentoSoloDe(clientId, d)) documentosQueSeBorran++;
    else documentosCompartidos++;
  }
  return {
    mensajes: messages.filter((m) => m.clientId === clientId).length,
    documentosQueSeBorran,
    documentosCompartidos,
  };
};

/** Un documento se borra con el cliente si se compartió solo con él (no los de visibilidad "todos"). */
export const documentoSoloDe = (
  clientId: string,
  d: { visibility: 'all' | 'selected'; clientIds: string[] },
): boolean => d.visibility === 'selected' && d.clientIds.every((id) => id === clientId);
