import { hoy, sumarDias } from '@efe/shared/fechas';
import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

interface EmisorRes {
  id: string;
  nombre: string;
  cantidadOns: number;
}
interface ONAdminRes {
  id: string;
  ticker: string;
  publicada: boolean;
  flujos: { fecha: string; interes: string; amortizacion: string }[];
  precios: {
    precio: string;
    montoOperado: string | null;
    montoOperadoPesos: string | null;
    moneda: string;
    fecha: string;
    fuente: string;
  }[];
}
interface ONRes {
  ticker: string;
  precio: { precio: string; moneda: string } | null;
  analisis: { tir: string | null; paridad: string | null; vencida: boolean };
  emisor: { nombre: string; clasificacion: string | null };
}

describe('Obligaciones negociables (e2e)', () => {
  let t: AppDePrueba;
  let free: UsuarioDePrueba;
  let premium: UsuarioDePrueba;
  let admin: UsuarioDePrueba;
  const marca = `E${String(Date.now()).slice(-6)}`;
  const emisores: string[] = [];
  const hoyAr = hoy();
  const emision = sumarDias(hoyAr, -100);
  const vencimiento = sumarDias(hoyAr, 365);

  const on = (ticker: string, emisorId: string, extra: Record<string, unknown> = {}) => ({
    ticker,
    nombre: `${marca} Clase 1`,
    emisorId,
    monedaEmision: 'USD',
    ley: 'ARGENTINA',
    fechaEmision: emision,
    fechaVencimiento: vencimiento,
    tasaAnual: '8',
    tipoTasa: 'FIJA',
    frecuencia: 'AL_VENCIMIENTO',
    amortizacion: '100 % al vencimiento',
    flujos: [{ fecha: vencimiento, interes: '8', amortizacion: '100' }],
    ...extra,
  });

  const adminPost = (url: string, body: unknown) =>
    request(t.server)
      .post(`/api/v1/admin/${url}`)
      .set('Authorization', admin.auth)
      .send(body as object);

  beforeAll(async () => {
    t = await crearAppDePrueba();
    free = await crearUsuario(t.server, 'ons-free');
    premium = await crearUsuario(t.server, 'ons-premium');
    admin = await crearUsuario(t.server, 'ons-admin');
    await t.prisma.usuario.update({ where: { id: admin.id }, data: { rol: 'ADMIN' } });
    await t.prisma.usuario.update({ where: { id: premium.id }, data: { plan: 'PREMIUM' } });
  });

  afterAll(async () => {
    await t.prisma.obligacionNegociable.deleteMany({ where: { emisorId: { in: emisores } } });
    await t.prisma.emisor.deleteMany({ where: { id: { in: emisores } } });
    await borrarUsuarios(t.prisma, [free, premium, admin]);
    await t.app.close();
  });

  it('solo los admins cargan emisores y ON; la clasificación pide criterio y fecha', async () => {
    await request(t.server)
      .post('/api/v1/admin/emisores')
      .set('Authorization', premium.auth)
      .send({ nombre: 'x' })
      .expect(403);
    await adminPost('emisores', { nombre: `${marca} SA`, clasificacion: 'VERDE' }).expect(400);
  });

  it('flujo completo: emisor, ON, precio, publicación y lectura para Premium', async () => {
    const e = (
      await adminPost('emisores', {
        nombre: `${marca} SA`,
        sector: 'Energía',
        clasificacion: 'VERDE',
        criterio: 'Calificación AAA(arg) y deuda baja',
        clasificadoEn: hoyAr,
      }).expect(201)
    ).body as EmisorRes;
    emisores.push(e.id);

    // Amortizaciones que suman más de 100, o nada → 400.
    await adminPost(
      'ons',
      on(`${marca}X`, e.id, {
        flujos: [{ fecha: vencimiento, interes: '8', amortizacion: '110' }],
      }),
    ).expect(400);
    await adminPost(
      'ons',
      on(`${marca}X`, e.id, {
        flujos: [{ fecha: vencimiento, interes: '8', amortizacion: '0' }],
      }),
    ).expect(400);

    const creada = (await adminPost('ons', on(`${marca}o`, e.id)).expect(201)).body as ONAdminRes;
    expect(creada.ticker).toBe(`${marca}O`);
    expect(creada.publicada).toBe(false);
    expect(creada.flujos).toHaveLength(1);

    // Ticker repetido → 409.
    await adminPost('ons', on(`${marca}O`, e.id)).expect(409);

    // El emisor con ON no se puede borrar.
    await request(t.server)
      .delete(`/api/v1/admin/emisores/${e.id}`)
      .set('Authorization', admin.auth)
      .expect(409);

    // Sin publicar no la ve nadie.
    await request(t.server)
      .get(`/api/v1/ons/${marca}O`)
      .set('Authorization', premium.auth)
      .expect(404);

    const conPrecio = (
      await adminPost(`ons/${creada.id}/precios`, { precio: '100', fecha: hoyAr }).expect(201)
    ).body as ONAdminRes;
    expect(conPrecio.precios[0]).toMatchObject({ moneda: 'USD', fuente: 'Carga manual EFE' });
    // Cargar otra vez el mismo día reemplaza.
    const otra = (
      await adminPost(`ons/${creada.id}/precios`, { precio: '98.5', fecha: hoyAr }).expect(201)
    ).body as ONAdminRes;
    expect(otra.precios).toHaveLength(1);
    expect(otra.precios[0]?.precio).toBe('98.50');

    // Varios precios de una vez (tabla pegada en el admin): todos o ninguno.
    const ayer = sumarDias(hoyAr, -1);
    await adminPost('ons/precios', {
      fecha: ayer,
      precios: [
        { onId: creada.id, precio: '97' },
        { onId: 'no-existe', precio: '90' },
      ],
    }).expect(404);
    await adminPost('ons/precios', {
      fecha: ayer,
      precios: [
        { onId: creada.id, precio: '97' },
        { onId: creada.id, precio: '96' },
      ],
    }).expect(400);
    expect(
      (
        await adminPost('ons/precios', {
          fecha: ayer,
          precios: [
            {
              onId: creada.id,
              precio: '97',
              montoOperado: '39430.52',
              montoOperadoPesos: '85120300.5',
            },
          ],
        }).expect(201)
      ).body,
    ).toEqual({ actualizadas: 1 });
    // Pegar otra vez sin monto deja el que había; un monto mal escrito no pasa.
    await adminPost('ons/precios', {
      fecha: ayer,
      precios: [{ onId: creada.id, precio: '97' }],
    }).expect(201);
    await adminPost('ons/precios', {
      fecha: ayer,
      precios: [{ onId: creada.id, precio: '97', montoOperado: '39.430,52' }],
    }).expect(400);
    const conDos = (
      await request(t.server)
        .get(`/api/v1/admin/ons/${creada.id}`)
        .set('Authorization', admin.auth)
        .expect(200)
    ).body as ONAdminRes;
    expect(
      conDos.precios.map((p) => [p.fecha, p.precio, p.montoOperado, p.montoOperadoPesos]),
    ).toEqual([
      [hoyAr, '98.50', null, null],
      [ayer, '97.00', '39430.52', '85120300.50'],
    ]);

    await request(t.server)
      .put(`/api/v1/admin/ons/${creada.id}`)
      .set('Authorization', admin.auth)
      .send(on(`${marca}O`, e.id, { publicada: true }))
      .expect(200);

    // FREE no tiene el analizador.
    await request(t.server).get('/api/v1/ons').set('Authorization', free.auth).expect(403);

    const lista = (
      await request(t.server).get('/api/v1/ons').set('Authorization', premium.auth).expect(200)
    ).body as ONRes[];
    const mia = lista.find((o) => o.ticker === `${marca}O`);
    expect(mia?.emisor).toEqual({
      nombre: `${marca} SA`,
      clasificacion: 'VERDE',
      sector: 'Energía',
    });
    expect(mia?.precio?.precio).toBe('98.50');
    expect(Number(mia?.analisis.tir)).toBeGreaterThan(8);
    expect(mia?.analisis.vencida).toBe(false);

    const detalle = (
      await request(t.server)
        .get(`/api/v1/ons/${marca.toLowerCase()}o`)
        .set('Authorization', premium.auth)
        .expect(200)
    ).body as ONRes & { flujos: unknown[]; emisor: { criterio: string } };
    expect(detalle.flujos).toHaveLength(1);
    expect(detalle.emisor.criterio).toContain('AAA');
    expect(detalle.analisis.paridad).not.toBeNull();

    // Borrar la ON y después el emisor.
    await request(t.server)
      .delete(`/api/v1/admin/ons/${creada.id}`)
      .set('Authorization', admin.auth)
      .expect(204);
    await request(t.server)
      .delete(`/api/v1/admin/emisores/${e.id}`)
      .set('Authorization', admin.auth)
      .expect(204);
  });

  it('ON precargada: sin fecha de emisión, con moneda de pago, monitor y calendario', async () => {
    const e = (await adminPost('emisores', { nombre: `${marca} Pre SA` }).expect(201))
      .body as EmisorRes;
    emisores.push(e.id);
    const anterior = sumarDias(hoyAr, -90);
    const proximo = sumarDias(hoyAr, 92);
    const vence = sumarDias(hoyAr, 274);
    const creada = (
      await adminPost(
        'ons',
        on(`${marca}P`, e.id, {
          fechaEmision: null,
          fechaVencimiento: vence,
          monedaPago: 'CCL',
          frecuencia: 'SEMESTRAL',
          publicada: true,
          enMonitor: true,
          enCurvaPrincipal: true,
          revisar: true,
          camposRevisar: ['CRONOGRAMA', 'VENCIMIENTO', 'CRONOGRAMA'],
          origenDatos: 'Excel de Flor',
          motivoRevision: 'Confirmar la amortización',
          flujos: [
            { fecha: anterior, interes: '4', amortizacion: '0' },
            { fecha: proximo, interes: '4', amortizacion: '0' },
            { fecha: vence, interes: '4', amortizacion: '100' },
          ],
        }),
      ).expect(201)
    ).body as ONAdminRes & { revisar: boolean; origenDatos: string; fechaEmision: null };
    expect(creada).toMatchObject({
      camposRevisar: ['CRONOGRAMA', 'VENCIMIENTO'],
      revisar: true,
      origenDatos: 'Excel de Flor',
      motivoRevision: 'Confirmar la amortización',
      fechaEmision: null,
    });

    const lista = (
      await request(t.server).get('/api/v1/ons').set('Authorization', premium.auth).expect(200)
    ).body as (ONRes & {
      monedaPago: string;
      enMonitor: boolean;
      enCurvaPrincipal: boolean;
      mesesPago: number[];
      fechaEmision: null;
    })[];
    const mia = lista.find((o) => o.ticker === `${marca}P`);
    expect(mia).toMatchObject({
      monedaPago: 'CCL',
      enMonitor: true,
      enCurvaPrincipal: true,
      fechaEmision: null,
    });
    expect(mia?.mesesPago).toEqual(
      [...new Set([Number(proximo.slice(5, 7)), Number(vence.slice(5, 7))])].sort((a, b) => a - b),
    );
    // Lo interno del admin no sale a los usuarios.
    expect(mia).not.toHaveProperty('revisar');
    expect(mia).not.toHaveProperty('origenDatos');
    expect(mia).not.toHaveProperty('motivoRevision');

    await request(t.server)
      .get('/api/v1/ons/calendario')
      .set('Authorization', free.auth)
      .expect(403);
    await request(t.server)
      .get('/api/v1/ons/calendario?monitor=quizas')
      .set('Authorization', premium.auth)
      .expect(400);
    const cal = (
      await request(t.server)
        .get('/api/v1/ons/calendario?monitor=true')
        .set('Authorization', premium.auth)
        .expect(200)
    ).body as {
      desde: string;
      meses: { mes: string; pagos: { ticker: string; total: string; monedaPago: string }[] }[];
    };
    expect(cal.desde).toBe(hoyAr);
    expect(cal.meses).toHaveLength(12);
    const pagos = cal.meses.flatMap((m) => m.pagos).filter((p) => p.ticker === `${marca}P`);
    // El pago anterior no cuenta; el próximo y el vencimiento sí.
    expect(pagos.map((p) => p.total)).toEqual(['4.0000', '104.0000']);
    expect(pagos[0]?.monedaPago).toBe('CCL');

    await request(t.server)
      .delete(`/api/v1/admin/ons/${creada.id}`)
      .set('Authorization', admin.auth)
      .expect(204);
  });
});
