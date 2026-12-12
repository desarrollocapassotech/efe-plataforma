import type { ResumenMoneda } from '@efe/shared/schemas';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ResumenDelMes } from './ResumenDelMes';

const RESUMEN = {
  moneda: 'ARS',
  ingresos: '1000000.00',
  gastos: '400000.00',
  ingresosPorVenir: '0.00',
  gastosPorVenir: '0.00',
  saldo: '600000.00',
  aportesObjetivos: '0.00',
  disponible: '600000.00',
  porcentajeGastado: '40.00',
  gastosMovimientos: '400000.00',
  gastosTarjeta: '0.00',
  porCategoria: [],
  comparacionMesAnterior: null,
} as unknown as ResumenMoneda;

describe('ResumenDelMes', () => {
  it('tocar Ingresos o Egresos abre la carga de ese tipo', async () => {
    const onCargar = vi.fn();
    const user = userEvent.setup();
    render(<ResumenDelMes resumen={RESUMEN} onCargar={onCargar} />);
    await user.click(screen.getByRole('button', { name: /Cargar ingreso/ }));
    expect(onCargar).toHaveBeenLastCalledWith('INGRESO');
    await user.click(screen.getByRole('button', { name: /Cargar egreso/ }));
    expect(onCargar).toHaveBeenLastCalledWith('GASTO');
  });

  it('sin onCargar, las cifras no son botones', () => {
    render(<ResumenDelMes resumen={RESUMEN} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Ingresos')).toBeInTheDocument();
  });

  it('resta lo puesto en objetivos y lleva a Objetivos', async () => {
    const onVerObjetivos = vi.fn();
    const user = userEvent.setup();
    render(
      <ResumenDelMes
        resumen={{ ...RESUMEN, aportesObjetivos: '150000.00', disponible: '450000.00' }}
        onVerObjetivos={onVerObjetivos}
      />,
    );
    expect(screen.getByText(/450\.000/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /objetivos: \$\s150\.000/ }));
    expect(onVerObjetivos).toHaveBeenCalled();
  });

  it('sin aportes en el mes, no muestra la fila de objetivos', () => {
    render(<ResumenDelMes resumen={RESUMEN} />);
    expect(screen.queryByText(/objetivos/)).not.toBeInTheDocument();
  });
});
