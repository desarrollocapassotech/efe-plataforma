import { useState } from 'react';
import { useRouteError } from 'react-router-dom';
import { PantallaCarga, PantallaError } from '@/components/Pantallas';
import { Button } from '@/components/ui/button';
import { esErrorDeCarga, recargarUnaVez } from '@/lib/recarga';

/**
 * Error de cualquier pantalla (errorElement de la raíz). Si es un archivo de una versión
 * anterior que ya no está, recarga sola una vez; si no, un mensaje corto con "Recargar".
 */
export function ErrorDeRuta() {
  const error = useRouteError();
  // Se decide una sola vez al montar: el reload no es instantáneo y no hay que reintentar.
  const [recargando] = useState(() => esErrorDeCarga(error) && recargarUnaVez());

  if (recargando) return <PantallaCarga />;

  return (
    <PantallaError
      titulo="No pudimos abrir esta pantalla"
      mensaje={
        esErrorDeCarga(error) ? 'Revisá tu conexión y volvé a intentar.' : 'Volvé a intentar.'
      }
      acciones={<Button onClick={() => window.location.reload()}>Recargar</Button>}
    />
  );
}
