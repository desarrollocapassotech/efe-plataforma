import type { Categoria, Movimiento, Tarjeta } from '@efe/shared/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { FormularioCompra } from '@/features/tarjetas/components/FormularioCompra';
import { FormularioMovimiento } from './FormularioMovimiento';

vi.mock('@/lib/api', () => ({ api: vi.fn().mockResolvedValue({}) }));

const CATEGORIAS: Categoria[] = [
  {
    id: 'g1',
    nombre: 'Ropa',
    tipo: 'GASTO',
    icono: '👕',
    color: '#E0673C',
    esDefault: true,
    orden: 0,
    archivada: false,
  },
];

const TARJETA = {
  id: 't1',
  nombre: 'Visa',
  red: 'VISA',
  ultimos4: null,
  color: null,
  diaCierre: 25,
  diaVencimiento: 5,
  archivada: false,
  creadoEn: '2026-11-01T00:00:00.000Z',
  proximoResumen: {
    periodo: '2026-12',
    fechaCierre: '2026-11-25',
    fechaVencimiento: '2026-12-05',
    saldos: [],
  },
} as unknown as Tarjeta;

const EGRESO = {
  id: 'm1',
  tipo: 'GASTO',
  monto: '45000.00',
  moneda: 'ARS',
  fecha: '2026-11-20',
  descripcion: 'Zapatillas',
  categoria: { id: 'g1', nombre: 'Ropa', color: '#E0673C', icono: '👕' },
  recurrenciaId: null,
} as unknown as Movimiento;

const compra = (moneda: 'ARS' | 'USD') => ({
  tarjetaId: 't1',
  cuota: {
    compraId: 'c1',
    descripcion: 'Zapatillas',
    fechaCompra: '2026-11-20',
    numero: 1,
    cantidadCuotas: 3,
    monto: '15000.00',
    montoTotal: '45000.00',
    moneda,
    categoria: { id: 'g1', nombre: 'Ropa', color: '#E0673C', icono: '👕' },
  },
});

const envolver = (hijo: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{hijo}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => vi.mocked(api).mockClear());

describe('cambiar la forma de pago de algo ya cargado', () => {
  it('un egreso de contado se puede pasar a tarjeta: viaja con lo cargado y qué reemplaza', async () => {
    const onConTarjeta = vi.fn();
    const user = userEvent.setup();
    render(
      envolver(
        <FormularioMovimiento
          inicial={EGRESO}
          categorias={CATEGORIAS}
          onListo={vi.fn()}
          onConTarjeta={onConTarjeta}
        />,
      ),
    );
    await user.click(screen.getByRole('radio', { name: 'Tarjeta de crédito' }));
    expect(onConTarjeta).toHaveBeenCalledWith({
      monto: '45000.00',
      categoriaId: 'g1',
      fecha: '2026-11-20',
      descripcion: 'Zapatillas',
      reemplaza: { clase: 'movimiento', movimiento: EGRESO },
    });
  });

  it('un egreso fijo no ofrece pasar a tarjeta (el mes que viene se cargaría de contado)', () => {
    render(
      envolver(
        <FormularioMovimiento
          inicial={{ ...EGRESO, recurrenciaId: 'r1' }}
          categorias={CATEGORIAS}
          onListo={vi.fn()}
          onConTarjeta={vi.fn()}
        />,
      ),
    );
    expect(screen.queryByRole('radio', { name: 'Tarjeta de crédito' })).not.toBeInTheDocument();
  });

  it('al guardar la compra que reemplaza al egreso, se crea la compra y se borra el egreso', async () => {
    const user = userEvent.setup();
    const onListo = vi.fn();
    render(
      envolver(
        <FormularioCompra
          borrador={{
            monto: '45000.00',
            categoriaId: 'g1',
            fecha: '2026-11-20',
            descripcion: 'Zapatillas',
            reemplaza: { clase: 'movimiento', movimiento: EGRESO },
          }}
          tarjetas={[TARJETA]}
          categorias={CATEGORIAS}
          onListo={onListo}
          onSinTarjeta={vi.fn()}
        />,
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(onListo).toHaveBeenCalled());
    const llamadas = vi.mocked(api).mock.calls.map(([ruta, op]) => `${op?.method} ${ruta}`);
    expect(llamadas).toEqual(['POST /tarjetas/compras', 'DELETE /movimientos/m1']);
  });

  it('una compra en pesos se puede pasar a contado por el total', async () => {
    const onSinTarjeta = vi.fn();
    const user = userEvent.setup();
    const existente = compra('ARS');
    render(
      envolver(
        <FormularioCompra
          existente={existente}
          tarjetas={[TARJETA]}
          categorias={CATEGORIAS}
          onListo={vi.fn()}
          onSinTarjeta={onSinTarjeta}
        />,
      ),
    );
    await user.click(screen.getByRole('radio', { name: 'Contado' }));
    expect(onSinTarjeta).toHaveBeenCalledWith(
      expect.objectContaining({ monto: '45000.00', reemplaza: { clase: 'compra', existente } }),
    );
  });

  it('una compra en dólares no ofrece contado (la cuenta es en pesos)', () => {
    render(
      envolver(
        <FormularioCompra
          existente={compra('USD')}
          tarjetas={[TARJETA]}
          categorias={CATEGORIAS}
          onListo={vi.fn()}
          onSinTarjeta={vi.fn()}
        />,
      ),
    );
    expect(screen.queryByRole('radio', { name: 'Contado' })).not.toBeInTheDocument();
  });

  it('el egreso que reemplaza a la compra se crea y después se borra la compra', async () => {
    const user = userEvent.setup();
    const onListo = vi.fn();
    render(
      envolver(
        <FormularioMovimiento
          inicial={{ tipo: 'GASTO' }}
          borrador={{
            monto: '45000.00',
            categoriaId: 'g1',
            fecha: '2026-11-20',
            descripcion: 'Zapatillas',
            reemplaza: { clase: 'compra', existente: compra('ARS') },
          }}
          categorias={CATEGORIAS}
          onListo={onListo}
          onConTarjeta={vi.fn()}
        />,
      ),
    );
    expect(screen.queryByRole('radio', { name: 'Ingreso' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(onListo).toHaveBeenCalled());
    const llamadas = vi.mocked(api).mock.calls.map(([ruta, op]) => `${op?.method} ${ruta}`);
    expect(llamadas).toEqual(['POST /movimientos', 'DELETE /tarjetas/compras/c1']);
  });
});
