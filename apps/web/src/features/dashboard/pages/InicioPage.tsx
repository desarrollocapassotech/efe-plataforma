import { Construction } from 'lucide-react';
import { Vacio } from '@/components/Estados';
import { Pagina } from '@/components/Pantallas';
import { useMe } from '@/features/perfil/hooks';

/**
 * Inicio en construcción: se está rehaciendo completo. Los bloques anteriores (resumen del
 * mes, gastos por categoría, tarjetas, objetivos) siguen en `../components` para reusarlos.
 */
export function InicioPage() {
  const { data: me } = useMe();

  return (
    <Pagina titulo={me?.nombre ? `Hola, ${me.nombre}` : 'Hola'} marca>
      <Vacio
        icono={Construction}
        titulo="Estamos rehaciendo el Inicio"
        texto="Muy pronto vas a ver acá un resumen nuevo. Mientras tanto, usá el menú para ir a tus movimientos, tarjetas y objetivos."
      />
    </Pagina>
  );
}
