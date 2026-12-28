import { useState } from 'react';
import type { SortDirection } from '@/components/SortableHead';

/**
 * Orden de una tabla con tres clics por columna: primero en su sentido inicial, después al
 * revés y al tercero vuelve al orden por defecto de la tabla (así se puede "limpiar").
 */
export function useOrdenTabla<K extends string>(
  porDefecto: { clave: K; direccion: SortDirection },
  direccionInicial: (clave: K) => SortDirection = () => 'asc',
) {
  const [sortKey, setSortKey] = useState<K>(porDefecto.clave);
  const [sortDirection, setSortDirection] = useState<SortDirection>(porDefecto.direccion);
  const inicialDe = (clave: K) =>
    clave === porDefecto.clave ? porDefecto.direccion : direccionInicial(clave);

  const handleSort = (clave: K) => {
    const inicial = inicialDe(clave);
    if (clave !== sortKey) {
      setSortKey(clave);
      setSortDirection(inicial);
    } else if (sortDirection === inicial && clave !== porDefecto.clave) {
      setSortDirection(inicial === 'asc' ? 'desc' : 'asc');
    } else if (clave === porDefecto.clave) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(porDefecto.clave);
      setSortDirection(porDefecto.direccion);
    }
  };

  return { sortKey, sortDirection, setSortDirection, handleSort };
}
