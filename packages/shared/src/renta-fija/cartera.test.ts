import { describe, expect, it } from 'vitest';
import {
  calendarioCobros,
  grupoCalificacion,
  grupoLaminaMinima,
  mesesDePago,
  minimaInversion,
  pagosProximos,
} from './cartera';
import { interesesCorridos } from './index';

describe('minimaInversion', () => {
  it('lámina × precio / 100', () => {
    expect(minimaInversion('50', '104')).toBe('52.00');
    expect(minimaInversion('1000', '102.35')).toBe('1023.50');
    expect(minimaInversion('1', '105.65')).toBe('1.06');
  });

  it('null si falta la lámina o el precio', () => {
    expect(minimaInversion(null, '100')).toBeNull();
    expect(minimaInversion('1000', null)).toBeNull();
    expect(minimaInversion('0', '100')).toBeNull();
  });
});

describe('grupoLaminaMinima', () => {
  it.each([
    ['1.00', 'UNA'],
    ['1', 'UNA'],
    ['50.00', 'HASTA_MIL'],
    ['1000.00', 'HASTA_MIL'],
    ['1100.00', 'MAS_DE_MIL'],
    ['10000', 'MAS_DE_MIL'],
  ] as const)('%s va a %s', (lamina, grupo) => {
    expect(grupoLaminaMinima(lamina)).toBe(grupo);
  });

  it('sin dato o inválida da null', () => {
    expect(grupoLaminaMinima(null)).toBeNull();
    expect(grupoLaminaMinima('0')).toBeNull();
    expect(grupoLaminaMinima('abc')).toBeNull();
  });
});

describe('grupoCalificacion', () => {
  it.each([
    ['AAA(arg)', 'AAA'],
    ['AAA (arg)', 'AAA'],
    ['AAA.ar*', 'AAA'],
    ['AA-(arg)', 'AA'],
    ['AA+(arg)', 'AA'],
    ['AA.ar*', 'AA'],
    ['A+(arg)', 'A'],
    ['A.ar*', 'A'],
    ['BBB-(arg)', 'BBB'],
    ['BBB (arg)', 'BBB'],
    ['BB-(arg)', 'BB_O_MENOS'],
    ['CCC(arg)', 'BB_O_MENOS'],
    ['A1+(arg)', 'CORTO_PLAZO'],
  ] as const)('%s → %s', (calificacion, grupo) => {
    expect(grupoCalificacion(calificacion)).toBe(grupo);
  });

  it('null si no hay o no se reconoce', () => {
    expect(grupoCalificacion(null)).toBeNull();
    expect(grupoCalificacion('-')).toBeNull();
    expect(grupoCalificacion('Sin calificar')).toBeNull();
  });
});

const flujos = [
  { fecha: '2026-07-15', interes: '4', amortizacion: '0' },
  { fecha: '2027-01-15', interes: '4', amortizacion: '0' },
  { fecha: '2027-07-15', interes: '4', amortizacion: '50' },
  { fecha: '2028-01-15', interes: '2', amortizacion: '50' },
] as const;

describe('mesesDePago', () => {
  it('meses con pagos en los próximos 12 meses', () => {
    expect(mesesDePago(flujos, '2026-12-18')).toEqual([1, 7]);
  });

  it('no cuenta un pago del mismo día ni los que ya pasaron', () => {
    expect(mesesDePago(flujos, '2027-07-15')).toEqual([1]);
    expect(mesesDePago(flujos, '2028-01-15')).toEqual([]);
  });
});

describe('calendarioCobros', () => {
  it('arma los meses desde la fecha, con los pagos de cada ON', () => {
    const cal = calendarioCobros(
      [
        { ticker: 'BBBBO', flujos },
        { ticker: 'AAAAO', flujos: [{ fecha: '2027-01-02', interes: '3.5', amortizacion: '100' }] },
      ],
      '2026-12-18',
      8,
    );
    expect(cal.map((m) => m.mes)).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
      '2027-06',
      '2027-07',
    ]);
    expect(cal[0]!.pagos).toEqual([]);
    expect(cal[1]!.pagos).toEqual([
      {
        ticker: 'AAAAO',
        fecha: '2027-01-02',
        interes: '3.5000',
        amortizacion: '100.0000',
        total: '103.5000',
      },
      {
        ticker: 'BBBBO',
        fecha: '2027-01-15',
        interes: '4.0000',
        amortizacion: '0.0000',
        total: '4.0000',
      },
    ]);
    expect(cal[7]!.pagos.map((p) => p.total)).toEqual(['54.0000']);
  });

  it('rechaza una cantidad de meses inválida', () => {
    expect(() => calendarioCobros([], '2026-12-18', 0)).toThrow(RangeError);
  });
});

describe('interesesCorridos sin fecha de emisión', () => {
  it('usa el pago anterior', () => {
    expect(interesesCorridos(flujos, null, '2026-10-15')).not.toBe('0.0000');
  });

  it('da 0 si no hay pago anterior ni emisión', () => {
    expect(interesesCorridos(flujos.slice(1), null, '2026-10-15')).toBe('0.0000');
  });
});

describe('pagosProximos', () => {
  const ons = [
    {
      ticker: 'BBB1O',
      emisor: 'Beta',
      flujos: [
        { fecha: '2026-12-20', interes: '4', amortizacion: '0' },
        { fecha: '2026-12-21', interes: '4', amortizacion: '0' },
        { fecha: '2026-12-28', interes: '4', amortizacion: '50' },
        { fecha: '2026-12-29', interes: '4', amortizacion: '50' },
      ],
    },
    {
      ticker: 'AAA1O',
      emisor: 'Alfa',
      flujos: [
        { fecha: '2026-12-24', interes: '0', amortizacion: '0' },
        { fecha: '2026-12-28', interes: '1.5', amortizacion: '0' },
      ],
    },
  ];

  it('toma los pagos de los próximos días, incluidos hoy y el último, ordenados', () => {
    expect(pagosProximos(ons, '2026-12-21', 7)).toEqual([
      {
        ticker: 'BBB1O',
        emisor: 'Beta',
        fecha: '2026-12-21',
        interes: '4.0000',
        amortizacion: '0.0000',
        total: '4.0000',
      },
      {
        ticker: 'AAA1O',
        emisor: 'Alfa',
        fecha: '2026-12-28',
        interes: '1.5000',
        amortizacion: '0.0000',
        total: '1.5000',
      },
      {
        ticker: 'BBB1O',
        emisor: 'Beta',
        fecha: '2026-12-28',
        interes: '4.0000',
        amortizacion: '50.0000',
        total: '54.0000',
      },
    ]);
  });

  it('sin pagos en el rango devuelve una lista vacía', () => {
    expect(pagosProximos(ons, '2027-01-05', 7)).toEqual([]);
  });

  it('rechaza una cantidad de días inválida', () => {
    expect(() => pagosProximos(ons, '2026-12-21', -1)).toThrow(RangeError);
  });
});
