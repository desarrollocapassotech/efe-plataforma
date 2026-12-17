import { type DocFirestore, fiscalDe, planificar, resumir, suscripcionDe } from './plan';

const d = (id: string, datos: Record<string, unknown>): DocFirestore => ({ id, datos });
const fiscalOk = {
  tipoDocumento: 'CUIT',
  numeroDocumento: '20123456789',
  condicionIva: 'MONOTRIBUTO',
};

const vacia = { clientes: [], brokers: [], planes: [], servicios: [] };

describe('migración admin → plan', () => {
  it('conserva los ids de Firestore y las referencias de Faktia', () => {
    const p = planificar({
      ...vacia,
      brokers: [d('bIOL', { name: 'IOL', fiscal: fiscalOk })],
      planes: [d('pl1', { nombre: 'Asesoramiento con seguimiento', precio: 14900 })],
      clientes: [
        d('cli1', {
          firstName: ' Ana ',
          lastName: 'Gómez',
          email: '',
          phone: '343',
          investorProfile: 'Conservador',
          brokers: ['Invertir Online'],
          suscripcion: {
            planId: 'pl1',
            desde: '2026-09',
            historial: [{ monto: 14900, desde: '2026-09' }],
          },
        }),
      ],
    });
    expect(p.brokers).toEqual([
      expect.objectContaining({ id: 'bIOL', faktiaReferencia: 'broker:bIOL' }),
    ]);
    const [c] = p.clientes;
    expect(c).toMatchObject({
      id: 'cli1',
      faktiaReferencia: 'cli1',
      nombre: 'Ana',
      email: null,
      telefono: '343',
      perfilInversor: 'CONSERVADOR',
      brokerIds: ['bIOL'],
      suscripcion: {
        planId: 'pl1',
        desde: '2026-09',
        hasta: null,
        historial: [{ monto: '14900.00', desde: '2026-09' }],
      },
    });
    expect(p.planes).toEqual([
      { id: 'pl1', nombre: 'Asesoramiento con seguimiento', precio: '14900.00' },
    ]);
    expect(p.avisos).toEqual([]);
  });

  it('brokers: texto legacy, repetidos (gana el que tiene datos fiscales) y faltantes', () => {
    const p = planificar({
      ...vacia,
      brokers: [d('b1', { name: 'balanz' }), d('b2', { name: 'Balanz', fiscal: fiscalOk })],
      clientes: [d('c1', { firstName: 'A', lastName: 'B', broker: 'BMB y Balanz capital' })],
    });
    const balanz = p.brokers.find((b) => b.nombre === 'Balanz');
    expect(balanz?.id).toBe('b2');
    expect(p.avisos.some((a) => a.includes('repetido (doc b1)'))).toBe(true);
    // BMB no tenía doc: se crea con un id estable (y es base: sin aviso).
    expect(p.clientes[0]!.brokerIds).toEqual(['migrado-bmb', 'b2']);
    expect(p.brokers.find((b) => b.id === 'migrado-bmb')?.faktiaReferencia).toBe(
      'broker:migrado-bmb',
    );
    expect(p.avisos.some((a) => a.includes('"BMB"'))).toBe(false);
  });

  it('reusa brokers que ya existen en Postgres por nombre', () => {
    const p = planificar(
      {
        ...vacia,
        brokers: [d('bf', { name: 'iol' })],
        clientes: [d('c', { firstName: 'A', lastName: 'B', brokers: ['IOL'] })],
      },
      [{ id: 'yaExiste', nombre: 'IOL' }],
    );
    expect(p.brokers).toEqual([]);
    expect(p.clientes[0]!.brokerIds).toEqual(['yaExiste']);
  });

  it('suscripción: montos repetidos, plan borrado e inválidas', () => {
    const r = suscripcionDe(
      {
        planId: 'borrado',
        desde: '2026-01',
        hasta: '2026-06',
        historial: [
          { monto: 10000, desde: '2026-03' },
          { monto: 9000, desde: '2026-01' },
          { monto: 9500, desde: '2026-01' },
          { monto: 'x', desde: '2026-02' },
        ],
      },
      new Set(),
    );
    expect(r.suscripcion).toEqual({
      planId: null,
      desde: '2026-01',
      hasta: '2026-06',
      historial: [
        { monto: '9500.00', desde: '2026-01' },
        { monto: '10000.00', desde: '2026-03' },
      ],
    });
    expect(r.avisos).toHaveLength(3);
    expect(suscripcionDe({ desde: 'mal' }, new Set()).suscripcion).toBeNull();
    expect(suscripcionDe({ desde: '2026-01', historial: [] }, new Set()).suscripcion).toBeNull();
    expect(suscripcionDe(undefined, new Set())).toEqual({ suscripcion: null, avisos: [] });
  });

  it('datos fiscales: limpia vacíos y avisa si están incompletos', () => {
    expect(fiscalDe({ ...fiscalOk, razonSocial: '', domicilio: ' Paraná ' }).fiscal).toEqual({
      ...fiscalOk,
      domicilio: 'Paraná',
    });
    expect(fiscalDe({ tipoDocumento: 'CUIT', numeroDocumento: '' })).toMatchObject({
      fiscal: null,
      error: expect.stringContaining('numeroDocumento'),
    });
    expect(fiscalDe({})).toEqual({ fiscal: null });
  });

  it('notas, fechas, deshabilitados y perfil desconocido', () => {
    const creado = new Date('2026-05-01T12:00:00Z');
    const p = planificar({
      ...vacia,
      clientes: [
        d('c', {
          firstName: 'A',
          lastName: 'B',
          investorProfile: 'Otro',
          createdAt: creado,
          deshabilitadoEn: creado,
          motivoDeshabilitacion: 'Se fue',
          notes: [
            { text: 'Hola', date: '2026-06-01T10:00:00.000Z' },
            { text: '  ' },
            { text: 'Sin fecha' },
          ],
        }),
      ],
    });
    expect(p.clientes[0]).toMatchObject({
      perfilInversor: null,
      creadoEn: creado,
      deshabilitadoEn: creado,
      motivoDeshabilitacion: 'Se fue',
      notas: [
        { texto: 'Hola', fecha: '2026-06-01T10:00:00.000Z' },
        { texto: 'Sin fecha', fecha: creado.toISOString() },
      ],
    });
    expect(p.avisos).toEqual(['cliente "A B": perfil "Otro" desconocido: queda vacío']);
  });

  it('resumen: lo facturable del mes vencido, sin deshabilitados', () => {
    const sus = (monto: number, hasta?: string) => ({
      desde: '2026-01',
      hasta,
      historial: [{ monto, desde: '2026-01' }],
    });
    const p = planificar({
      ...vacia,
      clientes: [
        d('a', { firstName: 'A', lastName: 'A', suscripcion: sus(14900) }),
        d('b', { firstName: 'B', lastName: 'B', suscripcion: sus(10000.5) }),
        d('c', { firstName: 'C', lastName: 'C', suscripcion: sus(5000, '2026-10') }),
        d('d', {
          firstName: 'D',
          lastName: 'D',
          suscripcion: sus(7000),
          deshabilitadoEn: new Date(),
        }),
      ],
    });
    expect(resumir(p, '2026-12')).toMatchObject({
      clientes: 4,
      habilitados: 3,
      deshabilitados: 1,
      conSuscripcion: 4,
      suscripcionesActivas: 2,
      periodo: '2026-11',
      facturablesEnPeriodo: 2,
      totalPeriodo: '24900.50',
    });
  });
});
