import { describe, expect, it } from 'vitest';
import {
  fechaLiquidacion,
  formatearDecimal,
  analizarON,
  armarCronograma,
  calcularInversion,
  diasEntre,
  duration,
  interesesCorridos,
  paridad,
  sumarMeses,
  tir,
  totalFlujo,
  valorResidual,
  type FlujoBono,
} from './index';

const bullet1Anio: FlujoBono[] = [{ fecha: '2027-01-01', interes: '10', amortizacion: '100' }];
const dosAnios: FlujoBono[] = [
  { fecha: '2027-01-01', interes: '10', amortizacion: '0' },
  { fecha: '2028-01-01', interes: '10', amortizacion: '100' },
];

describe('fechas', () => {
  it('diasEntre cuenta días reales', () => {
    expect(diasEntre('2026-01-01', '2027-01-01')).toBe(365);
    expect(diasEntre('2028-01-01', '2028-03-01')).toBe(60);
    expect(diasEntre('2026-03-01', '2026-02-01')).toBe(-28);
  });
  it('sumarMeses respeta fin de mes', () => {
    expect(sumarMeses('2026-08-31', -6)).toBe('2026-02-28');
    expect(sumarMeses('2026-02-28', 6, 31)).toBe('2026-08-31');
    expect(sumarMeses('2026-01-15', 12)).toBe('2027-01-15');
  });
});

describe('tir', () => {
  it('a la par con un solo pago a un año rinde la tasa del cupón', () => {
    expect(tir('100', '2026-01-01', bullet1Anio)).toBe('10.00');
  });
  it('bajo la par rinde más que el cupón', () => {
    expect(tir((110 / 1.08).toFixed(6), '2026-01-01', bullet1Anio)).toBe('8.00');
    expect(Number(tir('95', '2026-01-01', bullet1Anio))).toBeCloseTo(15.79, 2);
  });
  it('dos pagos anuales a la par: 10 %', () => {
    expect(tir('100', '2026-01-01', dosAnios)).toBe('10.00');
  });
  it('sin pagos pendientes, precio 0 o negativo → null', () => {
    expect(tir('100', '2027-01-01', bullet1Anio)).toBeNull();
    expect(tir('0', '2026-01-01', bullet1Anio)).toBeNull();
    expect(tir('-5', '2026-01-01', bullet1Anio)).toBeNull();
  });
  it('el pago del día de compra no se cobra', () => {
    expect(tir('100', '2027-01-01', dosAnios)).toBe('10.00');
  });
});

describe('duration', () => {
  it('Macaulay y modificada de un bono a 2 años con cupón 10 % a la par', () => {
    expect(duration('100', '2026-01-01', dosAnios)).toEqual({
      macaulay: '1.91',
      modificada: '1.74',
    });
  });
  it('un solo pago: la duration es el plazo', () => {
    expect(duration('100', '2026-01-01', bullet1Anio)?.macaulay).toBe('1.00');
  });
});

describe('valor técnico y paridad', () => {
  const flujos: FlujoBono[] = [
    { fecha: '2026-07-01', interes: '5', amortizacion: '50' },
    { fecha: '2027-01-01', interes: '2.5', amortizacion: '50' },
  ];
  it('valor residual descuenta lo amortizado hasta la fecha', () => {
    expect(valorResidual(flujos, '2026-06-30')).toBe('100.0000');
    expect(valorResidual(flujos, '2026-07-01')).toBe('50.0000');
    expect(valorResidual(flujos, '2027-01-02')).toBe('0.0000');
  });
  it('intereses corridos en proporción a los días del período', () => {
    // 90 de 181 días del primer período
    expect(interesesCorridos(flujos, '2026-01-01', '2026-04-01')).toBe('2.4862');
    expect(interesesCorridos(flujos, '2026-01-01', '2026-01-01')).toBe('0.0000');
    expect(interesesCorridos(flujos, '2026-01-01', '2027-02-01')).toBe('0.0000');
  });
  it('paridad = precio / valor técnico', () => {
    expect(paridad('98', '100')).toBe('98.00');
    expect(paridad('98', '0')).toBeNull();
  });
  it('analizarON junta todo', () => {
    const a = analizarON({
      flujos,
      fechaEmision: '2026-01-01',
      fecha: '2026-04-01',
      precio: '100',
    });
    expect(a.valorTecnico).toBe('102.4862');
    expect(a.paridad).toBe('97.57');
    expect(a.proximoPago?.fecha).toBe('2026-07-01');
    expect(a.vencida).toBe(false);
    expect(a.tir).not.toBeNull();
    const sinPrecio = analizarON({
      flujos,
      fechaEmision: '2026-01-01',
      fecha: '2026-04-01',
      precio: null,
    });
    expect(sinPrecio.tir).toBeNull();
    expect(sinPrecio.paridad).toBeNull();
    expect(
      analizarON({ flujos, fechaEmision: '2026-01-01', fecha: '2027-01-01', precio: null }).vencida,
    ).toBe(true);
  });
});

describe('calcularInversion', () => {
  it('escala los flujos al valor nominal comprado', () => {
    const r = calcularInversion({
      precio: '95',
      fechaCompra: '2026-01-01',
      valorNominal: '1000',
      flujos: dosAnios,
    });
    expect(r.costo).toBe('950.00');
    expect(r.cobros).toEqual([
      { fecha: '2027-01-01', interes: '100.00', amortizacion: '0.00', total: '100.00' },
      { fecha: '2028-01-01', interes: '100.00', amortizacion: '1000.00', total: '1100.00' },
    ]);
    expect(r.totalACobrar).toBe('1200.00');
    expect(r.totalIntereses).toBe('200.00');
    expect(r.diferencia).toBe('250.00');
    expect(Number(r.tir)).toBeGreaterThan(10);
  });
});

describe('armarCronograma', () => {
  it('semestral con amortización al vencimiento', () => {
    const c = armarCronograma({
      fechaEmision: '2026-01-15',
      fechaVencimiento: '2028-01-15',
      tasaAnual: '8',
      frecuencia: 'SEMESTRAL',
      cuotasAmortizacion: 1,
    });
    expect(c.map((f) => f.fecha)).toEqual(['2026-07-15', '2027-01-15', '2027-07-15', '2028-01-15']);
    expect(c.map((f) => f.amortizacion)).toEqual(['0.0000', '0.0000', '0.0000', '100.0000']);
    // 181 días × 8 % / 365
    expect(c[0]!.interes).toBe('3.9671');
  });
  it('amortiza en cuotas iguales al final y los intereses bajan con el residual', () => {
    const c = armarCronograma({
      fechaEmision: '2026-01-01',
      fechaVencimiento: '2028-01-01',
      tasaAnual: '10',
      frecuencia: 'ANUAL',
      cuotasAmortizacion: 2,
    });
    expect(c).toEqual([
      { fecha: '2027-01-01', interes: '10.0000', amortizacion: '50.0000' },
      { fecha: '2028-01-01', interes: '5.0000', amortizacion: '50.0000' },
    ]);
  });
  it('al vencimiento: un solo pago', () => {
    const c = armarCronograma({
      fechaEmision: '2026-01-01',
      fechaVencimiento: '2027-01-01',
      tasaAnual: '0',
      frecuencia: 'AL_VENCIMIENTO',
      cuotasAmortizacion: 1,
    });
    expect(c).toEqual([{ fecha: '2027-01-01', interes: '0.0000', amortizacion: '100.0000' }]);
  });
  it('rechaza vencimiento anterior a la emisión', () => {
    expect(() =>
      armarCronograma({
        fechaEmision: '2027-01-01',
        fechaVencimiento: '2026-01-01',
        tasaAnual: '5',
        frecuencia: 'ANUAL',
        cuotasAmortizacion: 1,
      }),
    ).toThrow(RangeError);
  });
});

describe('formatearDecimal', () => {
  it('agrupa miles con punto y usa coma decimal', () => {
    expect(formatearDecimal('1234.5')).toBe('1.234,50');
    expect(formatearDecimal('8.456', 1)).toBe('8,5');
    expect(formatearDecimal('-0.004')).toBe('0,00');
    expect(formatearDecimal('-12.5', 0)).toBe('-13');
  });
});

describe('totalFlujo', () => {
  it('suma interés y amortización sin errores de coma flotante', () => {
    expect(totalFlujo({ interes: '0.1', amortizacion: '0.2' })).toBe('0.3000');
    expect(totalFlujo({ interes: '4.25', amortizacion: '50' })).toBe('54.2500');
  });
});

describe('cronogramas con solo los pagos que faltan (como el Excel de Flor)', () => {
  // IRSA 8 % 2035 (IRCPD) tal cual la hoja Calculo TIRs: sin el cupón ya cobrado.
  const ircp: FlujoBono[] = [
    ['2027-03-30', '3.97', '0'],
    ['2027-09-30', '4.03', '0'],
    ['2028-03-30', '3.99', '0'],
    ['2028-09-30', '4.03', '0'],
    ['2029-03-30', '3.97', '0'],
    ['2029-09-30', '4.03', '0'],
    ['2030-03-30', '3.97', '0'],
    ['2030-09-30', '4.03', '0'],
    ['2031-03-30', '3.97', '0'],
    ['2031-09-30', '4.03', '0'],
    ['2032-03-30', '3.99', '0'],
    ['2032-09-30', '4.03', '0'],
    ['2033-03-30', '3.97', '33'],
    ['2033-09-30', '2.7', '0'],
    ['2034-03-30', '2.66', '33'],
    ['2034-09-30', '1.37', '0'],
    ['2035-03-30', '1.35', '34'],
  ].map(([fecha, interes, amortizacion]) => ({
    fecha: fecha!,
    interes: interes!,
    amortizacion: amortizacion!,
  }));

  it('la TIR da lo mismo que el XIRR de Flor (8,04 % a 102,35 el 19/12/2026)', () => {
    expect(tir('102.35', '2026-12-19', ircp)).toBe('8.04');
  });

  it('el valor residual es la suma de las amortizaciones que faltan', () => {
    expect(valorResidual(ircp, '2026-12-19')).toBe('100.0000');
    expect(valorResidual(ircp, '2033-06-01')).toBe('67.0000');
    // Una ON que ya devolvió parte del capital y solo trae las cuotas que faltan.
    const parcial: FlujoBono[] = [
      { fecha: '2027-02-25', interes: '2.33', amortizacion: '12.5' },
      { fecha: '2027-08-25', interes: '1.72', amortizacion: '12.5' },
    ];
    expect(valorResidual(parcial, '2026-12-21')).toBe('25.0000');
  });

  it('sin el pago anterior, los intereses corridos arrancan una frecuencia antes del próximo', () => {
    // 30/09/2026 → 19/12/2026 = 80 de 181 días del cupón de 3,97.
    expect(interesesCorridos(ircp, null, '2026-12-19', 'SEMESTRAL')).toBe('1.7547');
    expect(interesesCorridos(ircp, null, '2026-12-19')).toBe('0.0000');
    // La emisión pone el límite si fue después.
    expect(interesesCorridos(ircp, '2026-11-01', '2026-12-19', 'SEMESTRAL')).toBe('1.2789');
  });

  it('el análisis usa la frecuencia y no inventa pagos pasados', () => {
    const a = analizarON({
      flujos: ircp,
      fechaEmision: null,
      frecuencia: 'SEMESTRAL',
      fecha: '2026-12-19',
      precio: '102.35',
    });
    expect(a.valorTecnico).toBe('101.7547');
    expect(a.paridad).toBe('100.59');
    expect(a.proximoPago?.fecha).toBe('2027-03-30');
  });

  it('la compra se liquida al día siguiente', () => {
    expect(fechaLiquidacion('2026-12-21')).toBe('2026-12-22');
    expect(fechaLiquidacion('2026-12-31')).toBe('2027-01-01');
    expect(fechaLiquidacion('2028-02-28')).toBe('2028-02-29');
  });
});
