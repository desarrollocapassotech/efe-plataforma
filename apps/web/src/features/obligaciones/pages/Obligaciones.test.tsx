import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarioPage } from './CalendarioPage';
import { CurvaPage } from './CurvaPage';
import { CompararPage } from './CompararPage';
import { ObligacionesPage } from './ObligacionesPage';
import { ObligacionPage } from './ObligacionPage';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ api }));

const me = vi.hoisted(() => ({ actual: { data: undefined as unknown, isError: false } }));
vi.mock('@/features/perfil/hooks', () => ({
  useMe: () => ({ ...me.actual, refetch: vi.fn() }),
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
  enCurvaPrincipal: false,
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
    enCurvaPrincipal: true,
    monedaEmision: 'USD',
    fechaVencimiento: '2028-01-15',
    precio: {
      precio: '98.50',
      montoOperado: '8430.52',
      montoOperadoPesos: '5000000.00',
      moneda: 'USD',
      fecha: '2026-12-18',
      fuente: 'Carga manual EFE',
      actualizadoEn: '2026-12-18T17:20:00.000Z',
    },
    emisor: { nombre: 'Petrolera Uno', clasificacion: 'VERDE' },
    analisis: analisis('7.10', '1.02'),
  },
  {
    ...base,
    ticker: 'BBBBO',
    monedaEmision: 'USD',
    fechaVencimiento: '2031-01-15',
    precio: {
      precio: '90.00',
      montoOperado: '1300000.00',
      montoOperadoPesos: '250000000.00',
      moneda: 'USD',
      fecha: '2026-12-17',
      fuente: 'Carga manual EFE',
      actualizadoEn: '2026-12-17T17:20:00.000Z',
    },
    emisor: { nombre: 'Telco Dos', clasificacion: 'ROJO' },
    analisis: analisis('11.40', '3.40'),
    calificacion: 'BB(arg)',
    monedaPago: 'CCL',
    enMonitor: true,
    enCurvaPrincipal: false,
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
          <Route path="/mas/ons/curva" element={<CurvaPage />} />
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
    expect(await screen.findByText('Es del plan Premium')).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  it('mientras carga el plan no muestra el aviso de Premium', () => {
    me.actual = { data: undefined, isError: false };
    montar('/mas/ons');
    expect(screen.queryByText(/es del plan Premium/)).not.toBeInTheDocument();
  });

  it('muestra cuándo se actualizaron los precios por última vez', async () => {
    const enHoraAR = new Date(Date.now() - 60_000).toISOString();
    api.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/ons/precios-actualizados'
          ? { ultimaActualizacion: { en: enHoraAR, origen: 'AUTOMATICA', fuente: 'X' } }
          : lista,
      ),
    );
    montar('/mas/ons');
    expect(await screen.findByText(/^(hoy|ayer) \d\d:\d\d$/)).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/ons/precios-actualizados');
  });

  it('lista las ONs por rendimiento, muestra el gráfico y deja elegir dos para comparar', async () => {
    api.mockResolvedValue(lista);
    montar('/mas/ons');

    const enlaces = await screen.findAllByRole('link', { name: /O\b/ });
    expect(enlaces.map((e) => e.getAttribute('href'))).toEqual([
      '/mas/ons/BBBBO',
      '/mas/ons/AAAAO',
    ]);
    expect(screen.getByText('11,40%')).toBeInTheDocument();
    expect(screen.getByText('2 ONs')).toBeInTheDocument();

    // La curva tiene su propia página.
    expect(screen.getByRole('link', { name: /Curva de rendimientos/ })).toHaveAttribute(
      'href',
      '/mas/ons/curva',
    );

    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    const orden = screen.getByRole('radiogroup', { name: 'Ordenar por' });
    await userEvent.click(within(orden).getByRole('radio', { name: 'Vencen antes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 ONs' }));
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

  it('la curva arranca con las principales y deja sumar y ocultar otras', async () => {
    api.mockResolvedValue(lista);
    montar('/mas/ons/curva');
    // Solo AAAAO está marcada como principal en el admin.
    expect(await screen.findByRole('button', { name: 'Ocultar AAAAO' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ocultar BBBBO' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Sumar ON/ }));
    await userEvent.click(await screen.findByRole('button', { name: /BBBBO/ }));
    expect(screen.getByRole('button', { name: 'Ocultar BBBBO' })).toBeInTheDocument();
    // Con dos ONs ya hay máxima y mínima.
    expect(screen.getByText('BBBBO: 11,40 %')).toBeInTheDocument();
    expect(screen.getByText('AAAAO: 7,10 %')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ocultar BBBBO' }));
    expect(screen.getByRole('button', { name: 'Mostrar BBBBO' })).toBeInTheDocument();
    // Oculta, BBBBO deja de contar: AAAAO queda como máxima y mínima.
    expect(screen.getAllByText('AAAAO: 7,10 %')).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Sacar BBBBO de la curva' }));
    expect(screen.queryByRole('button', { name: /BBBBO/ })).not.toBeInTheDocument();
  });

  it('en la compu muestra una tabla con una fila por ON y deja elegir para comparar', async () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;
    try {
      api.mockResolvedValue(lista);
      montar('/mas/ons');
      const tabla = await screen.findByRole('table', { name: 'Listado de ONs' });
      const filas = within(tabla).getAllByRole('row');
      expect(filas).toHaveLength(3); // encabezado + 2 ONs
      expect(within(tabla).getByRole('columnheader', { name: /Liquidez/ })).toBeInTheDocument();
      expect(within(filas[1]!).getByRole('link', { name: 'BBBBO' })).toBeInTheDocument();
      await userEvent.click(within(tabla).getByRole('button', { name: 'Comparar BBBBO' }));
      await userEvent.click(within(tabla).getByRole('button', { name: 'Comparar AAAAO' }));
      expect(screen.getByRole('button', { name: /Comparar 2/ })).toBeEnabled();
    } finally {
      window.matchMedia = original;
    }
  });

  it('busca por empresa sin importar tildes ni mayúsculas', async () => {
    api.mockResolvedValue(lista);
    montar('/mas/ons');
    await screen.findAllByRole('link', { name: /O\b/ });
    await userEvent.type(screen.getByRole('searchbox', { name: /Buscar/ }), 'TÉLCO');
    expect(screen.getAllByRole('link', { name: /O\b/ }).map((e) => e.getAttribute('href'))).toEqual(
      ['/mas/ons/BBBBO'],
    );
    await userEvent.clear(screen.getByRole('searchbox', { name: /Buscar/ }));
    await userEvent.type(screen.getByRole('searchbox', { name: /Buscar/ }), 'zzz');
    expect(screen.getByText('No encontramos ONs con esa búsqueda')).toBeInTheDocument();
  });

  it('filtra por emisora, calificación y vencimiento desde el panel, al instante', async () => {
    api.mockResolvedValue(lista);
    montar('/mas/ons');
    await screen.findAllByRole('link', { name: /O\b/ });
    // Como la tabla de referencia: TIR, ley y pago, paridad y liquidez con su etiqueta.
    expect(screen.getAllByText('Semestral')).toHaveLength(2);
    expect(screen.getAllByText('Paridad baja')).toHaveLength(2);
    // Liquidez en dólares y en pesos, sin el número de volumen.
    expect(screen.getAllByRole('group', { name: 'Liquidez' })).toHaveLength(2);
    expect(screen.getAllByText('ARS')).toHaveLength(2);
    expect(screen.getAllByText('USD')).toHaveLength(2);
    expect(screen.getAllByText('baja')).toHaveLength(2);
    expect(screen.getAllByText('alta')).toHaveLength(2);
    expect(screen.queryByText('USD 8,4 mil')).not.toBeInTheDocument();

    const hrefs = () =>
      screen.getAllByRole('link', { name: /O\b/ }).map((e) => e.getAttribute('href'));
    // "Ordenar por" es excluyente; los demás grupos dejan tildar varias.
    const opcion = (grupo: string, nombre: string) => {
      const caja =
        screen.queryByRole('radiogroup', { name: grupo }) ??
        screen.getByRole('group', { name: grupo });
      return (
        within(caja).queryByRole('radio', { name: nombre }) ??
        within(caja).getByRole('checkbox', { name: nombre })
      );
    };

    // Sin "Qué ONs ver" (Elías, 30/12/2026).
    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    expect(screen.queryByRole('radiogroup', { name: 'Qué ONs ver' })).not.toBeInTheDocument();
    // El botón del pie ya cuenta lo que queda: el filtro se aplica sin apretar nada más.
    await userEvent.click(opcion('Emisora', 'Telco Dos'));
    await userEvent.click(screen.getByRole('button', { name: 'Ver 1 ON' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO']);
    expect(screen.getByText(/No es una recomendación de inversión/)).toBeInTheDocument();

    // Cada filtro activo queda como chip y se saca con un toque.
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro Telco Dos' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO', '/mas/ons/AAAAO']);

    // Los mismos filtros que el admin: emisora, legislación, calificación, rangos...
    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    await userEvent.click(opcion('Emisora', 'Petrolera Uno'));
    await userEvent.click(screen.getByRole('button', { name: 'Ver 1 ON' }));
    expect(hrefs()).toEqual(['/mas/ons/AAAAO']);

    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    await userEvent.click(opcion('Emisora', 'Todas'));
    await userEvent.click(opcion('Calificación', 'BB o menos'));
    await userEvent.click(screen.getByRole('button', { name: 'Ver 1 ON' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO']);
    expect(screen.getByText('1 de 2 ONs')).toBeInTheDocument();

    // Dos calificaciones a la vez: se suman.
    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    await userEvent.click(opcion('Calificación', 'AAA'));
    expect(opcion('Calificación', 'BB o menos')).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 ONs' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO', '/mas/ons/AAAAO']);

    // Rango de vencimiento por año.
    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Vencimiento desde' }), '2030');
    await userEvent.click(screen.getByRole('button', { name: 'Ver 1 ON' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO']);
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro Vence desde 2030' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO', '/mas/ons/AAAAO']);

    await userEvent.click(screen.getByRole('button', { name: /Filtrar/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar' }));
    await userEvent.click(opcion('Ordenar por', 'Más volumen'));
    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 ONs' }));
    expect(hrefs()).toEqual(['/mas/ons/BBBBO', '/mas/ons/AAAAO']);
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

    expect(await screen.findByText('Rojo: riesgo crediticio elevado')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/ons/bbbbo');
    // El criterio de EFE queda plegado: se abre con "Por qué".
    expect(screen.queryByText('Deuda alta y caja corta.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Por qué' }));
    expect(screen.getByText('Deuda alta y caja corta.')).toBeInTheDocument();
    expect(screen.getByText(/Rinde mucho para ser en dólares/)).toBeInTheDocument();
    expect(screen.getByText(/Vence en más de 3 años/)).toBeInTheDocument();
    expect(screen.getByText('Dólar cable (CCL)')).toBeInTheDocument();
    expect(screen.getByText('Monitor EFE')).toBeInTheDocument();
    expect(screen.getByText('11,40%')).toBeInTheDocument();
    expect(screen.getByText('US$ 90,00')).toBeInTheDocument();

    const calculadora = screen.getByRole('heading', { name: 'Calculá cuánto cobrarías' })
      .parentElement!.parentElement!;
    const vn = within(calculadora).getByLabelText('Cantidad (valor nominal)');
    await userEvent.clear(vn);
    await userEvent.type(vn, '2000');
    // 2.000 VN a 90 = 1.800; cobra 2 cupones de 4% y el capital: 80 + 80 + 2.000 = 2.160.
    expect(within(calculadora).getByText('US$ 1.800,00')).toBeInTheDocument();
    expect(within(calculadora).getByText('US$ 2.160,00')).toBeInTheDocument();
    expect(within(calculadora).getByText('+US$ 360,00')).toBeInTheDocument();
    // Lo que supone el cálculo se abre en un panel, a pedido.
    await userEvent.click(within(calculadora).getByRole('button', { name: 'Qué supone' }));
    expect(screen.getByText(/Mantenés la ON hasta el vencimiento/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    // El pago ya hecho queda escondido hasta pedirlo.
    expect(screen.queryByText('15/07/2025')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ver el pago anterior' }));
    expect(screen.getByText('15/07/2025')).toBeInTheDocument();

    // Los datos técnicos quedan guardados hasta pedirlos.
    expect(screen.queryByText('Paridad')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Más datos de la ON' }));
    expect(screen.getByText('Paridad')).toBeInTheDocument();
    expect(screen.getByText('Nueva York')).toBeInTheDocument();
  });

  it('la comparación avisa si se mezclan monedas', async () => {
    api.mockResolvedValue([lista[0], { ...lista[1], ticker: 'CCCCP', monedaEmision: 'ARS' }]);
    montar('/mas/ons/comparar?t=AAAAO,CCCCP');
    expect(await screen.findByText('Mezclás pesos y dólares')).toBeInTheDocument();
  });
});
