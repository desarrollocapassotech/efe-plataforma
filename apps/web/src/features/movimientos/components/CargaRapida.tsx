import { Plus } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Cargando, ErrorCarga } from '@/components/Estados';
import { Panel } from '@/components/ui/panel';
import { useCategorias } from '@/features/categorias/hooks';
import { FormularioCompra } from '@/features/tarjetas/components/FormularioCompra';
import { useTarjetas } from '@/features/tarjetas/hooks';
import { CargaRapidaContext, type PedidoCarga } from '../carga-rapida-context';
import { FormularioMovimiento } from './FormularioMovimiento';

function tituloDe(pedido: PedidoCarga): string {
  switch (pedido.modo) {
    case 'nuevo':
      // Una compra con tarjeta que pasa a contado sigue siendo una edición.
      return pedido.borrador?.reemplaza ? 'Editar egreso' : 'Cargar';
    case 'editar':
      return pedido.movimiento.tipo === 'GASTO' ? 'Editar egreso' : 'Editar ingreso';
    case 'compra':
      // Alta: mismo título que un gasto, se siente como un solo formulario.
      return pedido.existente || pedido.borrador?.reemplaza
        ? 'Editar compra con tarjeta'
        : 'Cargar';
  }
}

/**
 * El botón "+" va solo donde cargar es lo principal: Inicio, Movimientos y Tarjetas (ahí abre
 * directo una compra con tarjeta). En Objetivos y Más cada pantalla ya tiene su propio botón
 * de acción y un segundo "+" confundía y tapaba contenido en el celular.
 */
function botonDe(ruta: string): PedidoCarga | null {
  if (ruta.startsWith('/tarjetas')) return { modo: 'compra' };
  if (ruta === '/' || ruta.startsWith('/movimientos')) return { modo: 'nuevo', tipo: 'GASTO' };
  return null;
}

/**
 * Panel único de carga (gasto, ingreso, compra con tarjeta) + botón flotante "+". Cualquier
 * pantalla puede abrir el panel con useCargaRapida().
 */
export function CargaRapidaProvider({ children }: { children: ReactNode }) {
  const pedidoBoton = botonDe(useLocation().pathname);
  const [pedido, setPedido] = useState<PedidoCarga | null>(null);
  const [abierto, setAbierto] = useState(false);
  // Cambia en cada apertura: el formulario arranca de cero.
  const [apertura, setApertura] = useState(0);

  const valor = useMemo(
    () => ({
      abrir: (nuevo: PedidoCarga) => {
        setPedido(nuevo);
        setApertura((n) => n + 1);
        setAbierto(true);
      },
    }),
    [],
  );

  return (
    <CargaRapidaContext.Provider value={valor}>
      {children}

      {pedidoBoton && (
        <button
          type="button"
          onClick={() => valor.abrir(pedidoBoton)}
          aria-label={
            pedidoBoton.modo === 'compra' ? 'Cargar compra con tarjeta' : 'Cargar ingreso o egreso'
          }
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition hover:bg-primary-hover active:scale-95 lg:bottom-8 lg:right-8 lg:h-16 lg:w-16"
        >
          <Plus className="h-7 w-7" strokeWidth={2.5} />
        </button>
      )}

      {pedido && (
        <Panel abierto={abierto} onAbiertoChange={setAbierto} titulo={tituloDe(pedido)}>
          {abierto && (
            <ContenidoCarga
              key={apertura}
              pedido={pedido}
              onListo={() => setAbierto(false)}
              onCambiar={valor.abrir}
            />
          )}
        </Panel>
      )}
    </CargaRapidaContext.Provider>
  );
}

function ContenidoCarga({
  pedido,
  onListo,
  onCambiar,
}: {
  pedido: PedidoCarga;
  onListo: () => void;
  onCambiar: (pedido: PedidoCarga) => void;
}) {
  const categorias = useCategorias();
  const tarjetas = useTarjetas();

  if (categorias.isPending || tarjetas.isPending) return <Cargando forma="formulario" />;
  if ((categorias.isError && !categorias.data) || (tarjetas.isError && !tarjetas.data)) {
    return (
      <ErrorCarga
        onReintentar={() => {
          void categorias.refetch();
          void tarjetas.refetch();
        }}
      />
    );
  }

  if (pedido.modo === 'compra') {
    return (
      <FormularioCompra
        existente={pedido.existente}
        borrador={pedido.borrador}
        tarjetas={tarjetas.data}
        categorias={categorias.data}
        onListo={onListo}
        onSinTarjeta={(borrador) =>
          // Si la compra venía de un egreso de contado, se vuelve a editar ese egreso.
          borrador.reemplaza?.clase === 'movimiento'
            ? onCambiar({
                modo: 'editar',
                movimiento: borrador.reemplaza.movimiento,
                borrador: { ...borrador, reemplaza: undefined },
              })
            : onCambiar({ modo: 'nuevo', tipo: 'GASTO', borrador })
        }
      />
    );
  }

  return (
    <FormularioMovimiento
      inicial={pedido.modo === 'editar' ? pedido.movimiento : { tipo: pedido.tipo }}
      borrador={pedido.borrador}
      categorias={categorias.data}
      onListo={onListo}
      onConTarjeta={(borrador) =>
        // Si el egreso venía de una compra con tarjeta, se vuelve a editar esa compra.
        borrador.reemplaza?.clase === 'compra'
          ? onCambiar({
              modo: 'compra',
              existente: borrador.reemplaza.existente,
              borrador: { ...borrador, reemplaza: undefined },
            })
          : onCambiar({ modo: 'compra', borrador })
      }
    />
  );
}
