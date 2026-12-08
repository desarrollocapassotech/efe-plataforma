import {
  categoriaEquivalente,
  colorHex,
  type GastoViejo,
  type IngresoViejo,
  nombreBase,
  planificar,
  totalesMigrados,
  totalesViejos,
} from './plan';

const gasto = (id: string, date: string, amount: number, extra: Partial<GastoViejo> = {}) =>
  ({ id, date, amount, category: 'Comida', description: 'Súper', ...extra }) as GastoViejo;
const ingreso = (id: string, date: string, amount: number, description = 'Sueldo') =>
  ({ id, date, amount, description }) as IngresoViejo;

/** Las N cuotas como las creaba la app vieja (una por mes, monto = total / N). */
const cuotas = (base: string, desde: string, total: number, original: number, id = base) =>
  Array.from({ length: total }, (_, k) => {
    const [y, m] = desde.split('-').map(Number) as [number, number];
    const mes = new Date(Date.UTC(y, m - 1 + k, 1));
    const fecha = `${mes.getUTCFullYear()}-${String(mes.getUTCMonth() + 1).padStart(2, '0')}-10`;
    return gasto(`${id}-${k + 1}`, fecha, original / total, {
      category: 'Casa',
      description: `${base} (Cuota ${k + 1}/${total})`,
      installments: { total, current: k + 1, originalAmount: original },
    });
  });

describe('migración gastos → plan', () => {
  it('gastos e ingresos comunes, montos a 2 decimales', () => {
    const plan = planificar(
      [gasto('g1', '2026-03-05', 1234.567)],
      [ingreso('i1', '2026-03-01', 500000)],
    );
    expect(plan.movimientos).toEqual([
      {
        origenId: 'i1',
        tipo: 'INGRESO',
        monto: '500000.00',
        fecha: '2026-03-01',
        descripcion: 'Sueldo',
        categoria: null,
      },
      {
        origenId: 'g1',
        tipo: 'GASTO',
        monto: '1234.57',
        fecha: '2026-03-05',
        descripcion: 'Súper',
        categoria: 'Comida',
      },
    ]);
  });

  it('descarta los pares de transferencias entre cuentas y reporta los que no tienen par', () => {
    const plan = planificar(
      [
        gasto('t1', '2026-03-10', 1000, {
          category: 'Transferencias',
          description: 'Transferencia a Ahorro: viaje',
        }),
        gasto('t2', '2026-03-11', 50, {
          category: 'Transferencias',
          description: 'Transferencia a Ahorro: suelto',
        }),
      ],
      [ingreso('t1i', '2026-03-10', 1000, 'Transferencia de Gastos personales: viaje')],
    );
    expect(plan.transferenciasDescartadas).toEqual([
      { gastoId: 't1', ingresoId: 't1i', fecha: '2026-03-10', monto: '1000.00' },
    ]);
    expect(plan.transferenciasSinPar).toHaveLength(1);
    // La que no tiene par queda como gasto, sin categoría.
    expect(plan.movimientos).toEqual([
      expect.objectContaining({ origenId: 't2', tipo: 'GASTO', categoria: null }),
    ]);
  });

  it('agrupa cuotas completas en una compra, con el mes viejo como período', () => {
    const plan = planificar(cuotas('Heladera', '2026-11', 3, 1000), []);
    expect(plan.movimientos).toEqual([]);
    expect(plan.compras).toEqual([
      {
        descripcion: 'Heladera',
        categoria: 'Casa',
        fecha: '2026-11-10',
        montoTotal: '999.99',
        cuotas: [
          { origenId: 'Heladera-1', numero: 1, monto: '333.33', periodo: '2026-11' },
          { origenId: 'Heladera-2', numero: 2, monto: '333.33', periodo: '2026-12' },
          { origenId: 'Heladera-3', numero: 3, monto: '333.33', periodo: '2027-01' },
        ],
      },
    ]);
  });

  it('dos compras iguales en meses distintos no se mezclan', () => {
    const plan = planificar(
      [
        ...cuotas('Zapatillas', '2026-01', 2, 100, 'a'),
        ...cuotas('Zapatillas', '2026-05', 2, 100, 'b'),
      ],
      [],
    );
    expect(plan.compras.map((c) => c.fecha)).toEqual(['2026-01-10', '2026-05-10']);
  });

  it('si falta una cuota, no se agrupa: van como gastos sueltos y se reporta', () => {
    const incompletas = cuotas('Tele', '2026-02', 3, 300).filter((g) => !g.id.endsWith('-2'));
    const plan = planificar(incompletas, []);
    expect(plan.compras).toEqual([]);
    expect(plan.movimientos).toHaveLength(2);
    expect(plan.cuotasSueltas).toEqual([
      { descripcion: 'Tele', motivo: 'cuotas 1, 3 de 3', cantidad: 2 },
    ]);
  });

  it('descarta montos en cero y fechas inválidas', () => {
    const plan = planificar([gasto('z', '2026-01-01', 0), gasto('f', 'ayer', 10)], []);
    expect(plan.movimientos).toEqual([]);
    expect(plan.descartados.map((d) => d.id)).toEqual(['z', 'f']);
  });

  it('los totales por mes coinciden con los de la app vieja (sin transferencias)', () => {
    const gastos = [
      gasto('g1', '2026-11-03', 100.1),
      ...cuotas('Heladera', '2026-11', 3, 1000),
      gasto('t1', '2026-11-04', 70, {
        category: 'Transferencias',
        description: 'Transferencia a Ahorro: x',
      }),
    ];
    const ingresos = [
      ingreso('i1', '2026-11-01', 900),
      ingreso('t1i', '2026-11-04', 70, 'Transferencia de Gastos: x'),
    ];
    const plan = planificar(gastos, ingresos);
    expect(totalesMigrados(plan)).toEqual(totalesViejos(gastos, ingresos, plan));
    expect(totalesMigrados(plan).get('2026-11')).toEqual({ gastos: '433.43', ingresos: '900.00' });
  });
});

describe('ayudas', () => {
  it('nombreBase saca el sufijo de cuota', () => {
    expect(nombreBase('Heladera (Cuota 2/6)')).toBe('Heladera');
    expect(nombreBase('Café')).toBe('Café');
  });

  it('categoriaEquivalente: por nombre sin tildes y con equivalencias de la app vieja', () => {
    const existentes = ['Vivienda', 'Alimentación', 'Educación'];
    expect(categoriaEquivalente('Casa', existentes)).toBe('Vivienda');
    expect(categoriaEquivalente('Comida', existentes)).toBe('Alimentación');
    expect(categoriaEquivalente('educacion', existentes)).toBe('Educación');
    expect(categoriaEquivalente('Entrenamiento', existentes)).toBeNull();
  });

  it('colorHex: hex tal cual, nombres a hex y gris si no se reconoce', () => {
    expect(colorHex('#ec4899')).toBe('#EC4899');
    expect(colorHex('green')).toBe('#16A34A');
    expect(colorHex('cualquiera')).toBe('#64748B');
  });
});
