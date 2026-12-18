import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarioPage } from './CalendarioPage';
import { CompararPage } from './CompararPage';
import { ObligacionesPage } from './ObligacionesPage';
import { ObligacionPage } from './ObligacionPage';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api }));

const me = vi.hoisted(() => ({ actual: { data: undefined as unknown, isError: false } }));
vi.mock('@/features/perfil/hooks', () => ({
  useMe: () => ({ ...me.actual, refetch: vi.fn() }),
}));

// La curva usa medidas reales del navegador: en las pruebas alcanza con saber que se muestra.
vi.mock('../components/CurvaRendimientos', () => ({
  default: ({ puntos }: { puntos: unknown[] }) => <div>Curva con {puntos.length} puntos</div>,
}));

const conPlan = (features: string[]) => ({ data: { features }, isError: false });

const base = {
  nombre: 'ON Clase XX',
  ley: 'NUEVA_YORK',
  fechaEmision: '2025-01-15',
  tasaAnual: '8',
  tipoTasa: 'FIJA',
  descripcionTasa: null,
  frecuencia: 'SEMESTRAL',
  amortizacion: 'Al vencimiento',
  calificacion: 'AAA(arg)',
  calificadora: 'FIX',
  laminaMinima: '1',
  monedaPago: 'MEP',
  enMonitor: false,
  mesesPago: [1, 7],
} as const;

const analisis = (tir: string, dur: string) => ({
  fecha: '2026-12-18',
  valorResidual: '100.0000',
  interesesCorridos: '1.0000',
  valorTecnico: '101.0000',
  paridad: '97.52',
  tir,
  durationMacaulay: dur,
  durationModificada: dur,
  proximoPago: { fecha: '2027-01-15', interes: '4.0000', amortizacion: '0.0000' },
  vencida: false,
});

const lista = [
  {
    ...base,
    ticker: 'AAAAO',
    monedaEmision: 'USD',
    fechaVencimiento: '2028-01-15',
    precio: { precio: '98.50', moneda: 'USD', fecha: '2026-12-18', fuente: 'Carga manual EFE' },
    emisor: { nombre: 'Petrolera Uno', clasificacion: 'VERDE' },
    analisis: analisis('7.10', '1.02'),
  },
  {
    ...base,
    ticker: 'BBBBO',
    monedaEmision: 'USD',
    fechaVencimiento: '2031-01-15',
    precio: { precio: '90.00', moneda: 'USD', fecha: '2026-12-17', fuente: 'Carga manual EFE' },
    emisor: { nombre: 'Telco Dos', clasificacion: 'ROJO' },
    analisis: analisis('11.40', '3.40'),
    calificacion: 'BB(arg)',
    monedaPago: 'CCL',
    enMonitor: true,
  },
];

function montar(ruta: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/mas/ons" element={<ObligacionesPage />} />
          <Route path="/mas/ons/comparar" element={<CompararPage />} />
          <Route path="/mas/ons/calendario" element={<CalendarioPage />} />
          <Route path="/mas/ons/:ticker" element={<ObligacionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.mockReset();
  me.actual = conPlan(['analizador_on']);
});

describe('analizador de ONs', () => {
  it('sin el plan Premium muestra el aviso y no pide las ONs', async () => {
    me.actual = conPlan([]);
    montar('/mas/ons');
    expect(
      await screen.findByText('El analizador de obligaciones negociables es del plan Premium'),
    ).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  it('mientras carga el plan no muestra el aviso de Premium', () => {
    me.actual = { data: undefined, isError: false };
    montar('/mas/ons');
    expect(screen.queryByText(/es del plan Premium/)).not.toBeInTheDocument();
  });

  it('lista las ONs por TIR, muestra la curva y deja elegir dos para comparar', async () => {
    api.mockResolvedValue(lista);
    montar('/mas/ons');

    const enlaces = await screen.findAllByRole('link', { name: /O\b/ });
    expect(enlaces.map((e) => e.getAttribute('href'))).toEqual([
      '/mas/ons/BBBBO',
      '/mas/ons/AAAAO',
    ]);
    // La curva es lazy: en un runner lento puede aparecer después que la lista.
    expect(await screen.findByText('Curva con 2 puntos')).toBeInTheDocument();
    expect(screen.getByText('11,40%')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Vencen antes' }));
    expect(screen.getAllByRole('link', { name: /O\b/ }).map((e) => e.getAttribute('href'))).toEqual(
      ['/mas/ons/AAAAO', '/mas/ons/BBBBO'],
    );

    const comparar = screen.getAllByRole('button', { name: 'Comparar' });
    await userEvent.click(comparar[0]!);
    expect(screen.getByRole('button', { name: /Elegí otra para comparar/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Comparar' }));
    await userEvent.click(screen.getByRole('button', { name: /Comparar 2/ }));

    expect(await screen.findByText('Comparar ONs')).toBeInTheDocument();
    expect(screen.getByText('Petrolera Uno')).toBeInTheDocument();
    expect(screen.getByText('Telco Dos')).toBeInTheDocument();
  });

  it('filtra por monitor, moneda de pago y calificación, y muestra la mínima inversión', async () => {
    api.mockResolvedValue(lista);
    montar('/mas/ons');
    await screen.findAllByRole('link', { name: /O\b/ });
    // 1 VN a US$ 98,50 cada 100 = US$ 0,99.
    expect(screen.getByText('Mínimo US$ 0,99')).toBeInTheDocument();
    expect(screen.getAllByText('Paga en ene y jul')).toHaveLength(2);

    const hrefs = () =>
      screen.getAllByRole('link', { name: /O\b/ }).map((e) => e.getAttribute('href'));
    await userEvent.click(screen.getByRole('radio', { name: 'Monitor EFE' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO']);
    expect(screen.getByText(/no es una recomendación de inversión/)).toBeInTheDocument();

    const opcion = (grupo: string, nombre: string) =>
      within(screen.getByRole('radiogroup', { name: grupo })).getByRole('radio', { name: nombre });
    await userEvent.click(opcion('Vista', 'Todas'));
    await userEvent.click(opcion('Moneda de pago', 'Pagan en MEP'));
    expect(hrefs()).toEqual(['/mas/ons/AAAAO']);

    await userEvent.click(opcion('Moneda de pago', 'Todas'));
    await userEvent.click(opcion('Calificación', 'BB o menos'));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO']);
    expect(screen.getByText('1 de 2 ONs')).toBeInTheDocument();
  });

  it('el calendario muestra los pagos por mes y deja ver solo el monitor', async () => {
    api.mockResolvedValue({
      desde: '2026-12-18',
      meses: [
        {
          mes: '2027-01',
          pagos: [
            {
              ticker: 'AAAAO',
              emisor: 'Petrolera Uno',
              monedaPago: 'MEP',
              fecha: '2027-01-15',
              interes: '4.0000',
              amortizacion: '0.0000',
              total: '4.0000',
            },
          ],
        },
        { mes: '2027-02', pagos: [] },
      ],
    });
    montar('/mas/ons/calendario');
    expect(await screen.findByText('US$ 4,00')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/ons/calendario');
    expect(screen.getByText('Sin pagos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /AAAAO/ })).toHaveAttribute('href', '/mas/ons/AAAAO');

    await userEvent.click(screen.getByRole('radio', { name: 'Monitor EFE' }));
    expect(api).toHaveBeenCalledWith('/ons/calendario?monitor=true');
  });

  it('la ficha muestra el análisis, los consejos y calcula con otro valor nominal', async () => {
    api.mockResolvedValue({
      ...lista[1],
      emisor: {
        nombre: 'Telco Dos',
        sector: 'Telecomunicaciones',
        clasificacion: 'ROJO',
        criterio: 'Deuda alta y caja corta.',
        clasificadoEn: '2026-12-10',
      },
      notas: null,
      flujos: [
        { fecha: '2025-07-15', interes: '4', amortizacion: '0' },
        { fecha: '2027-01-15', interes: '4', amortizacion: '0' },
        { fecha: '2031-01-15', interes: '4', amortizacion: '100' },
      ],
    });
    montar('/mas/ons/bbbbo');

    expect(await screen.findByText('Deuda alta y caja corta.')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/ons/bbbbo');
    expect(screen.getByText('Rojo: riesgo crediticio elevado')).toBeInTheDocument();
    expect(screen.getByText(/rinde mucho para ser en dólares/)).toBeInTheDocument();
    expect(screen.getByText(/Vence en más de 3 años/)).toBeInTheDocument();
    expect(screen.getByText('Dólar cable (CCL)')).toBeInTheDocument();
    expect(screen.getByText('En el monitor de EFE')).toBeInTheDocument();

    const calculadora = screen.getByRole('heading', { name: 'Calculadora de rendimiento' })
      .parentElement!.parentElement!;
    const vn = within(calculadora).getByLabelText('Valor nominal (VN)');
    await userEvent.clear(vn);
    await userEvent.type(vn, '2000');
    // 2.000 VN a 90 = 1.800; cobra 2 cupones de 4% y el capital: 80 + 80 + 2.000 = 2.160.
    expect(within(calculadora).getByText('US$ 1.800,00')).toBeInTheDocument();
    expect(within(calculadora).getByText('US$ 2.160,00')).toBeInTheDocument();
    expect(within(calculadora).getByText('+US$ 360,00')).toBeInTheDocument();
    expect(
      within(calculadora).getByText(/Mantenés la ON hasta el vencimiento/),
    ).toBeInTheDocument();

    // El pago ya hecho queda escondido hasta pedirlo.
    expect(screen.queryByText('15/07/2025')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ver los 1 pagos anteriores' }));
    expect(screen.getByText('15/07/2025')).toBeInTheDocument();
  });

  it('la comparación avisa si se mezclan monedas', async () => {
    api.mockResolvedValue([lista[0], { ...lista[1], ticker: 'CCCCP', monedaEmision: 'ARS' }]);
    montar('/mas/ons/comparar?t=AAAAO,CCCCP');
    expect(await screen.findByText(/ONs en pesos y en dólares/)).toBeInTheDocument();
  });
});
