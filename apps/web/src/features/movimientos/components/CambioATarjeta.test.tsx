import { hoy } from '@efe/shared/fechas';
import type { Categoria, Tarjeta } from '@efe/shared/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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

const envolver = (hijo: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{hijo}</MemoryRouter>
  </QueryClientProvider>
);

describe('pasar a "Tarjeta de crédito" no obliga a cargar todo de nuevo', () => {
  it('el gasto pregunta "¿Cómo pagaste?" arriba y pasa lo ya cargado a la compra', async () => {
    const onConTarjeta = vi.fn();
    const user = userEvent.setup();
    render(
      envolver(
        <FormularioMovimiento
          inicial={{ tipo: 'GASTO' }}
          categorias={CATEGORIAS}
          onListo={vi.fn()}
          onConTarjeta={onConTarjeta}
        />,
      ),
    );
    await user.type(screen.getByRole('textbox', { name: 'Monto' }), '45000');
    await user.click(screen.getByRole('radio', { name: 'Ropa' }));
    await user.type(screen.getByRole('textbox', { name: /Nota/ }), 'Zapatillas');
    await user.click(screen.getByRole('radio', { name: 'Tarjeta de crédito' }));

    expect(onConTarjeta).toHaveBeenCalledWith({
      monto: '45000',
      categoriaId: 'g1',
      fecha: hoy(),
      descripcion: 'Zapatillas',
    });
  });

  it('la compra arranca con lo cargado y puede volver a "Efectivo o débito" sin perderlo', async () => {
    const onSinTarjeta = vi.fn();
    const user = userEvent.setup();
    const borrador = {
      monto: '45000',
      categoriaId: 'g1',
      fecha: '2026-11-20',
      descripcion: 'Zapatillas',
    };
    render(
      envolver(
        <FormularioCompra
          borrador={borrador}
          tarjetas={[TARJETA]}
          categorias={CATEGORIAS}
          onListo={vi.fn()}
          onSinTarjeta={onSinTarjeta}
        />,
      ),
    );
    expect(screen.getByRole('textbox', { name: 'Monto total' })).toHaveValue('45.000');
    expect(screen.getByRole('radio', { name: 'Ropa' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByDisplayValue('Zapatillas')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tarjeta de crédito' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await user.click(screen.getByRole('radio', { name: 'Efectivo o débito' }));
    expect(onSinTarjeta).toHaveBeenCalledWith(borrador);
  });
});
