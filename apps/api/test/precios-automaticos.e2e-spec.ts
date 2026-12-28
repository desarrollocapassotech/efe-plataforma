import { hoy, sumarDias } from '@efe/shared/fechas';
import type { EstadoPreciosAutomaticos, ONAdmin, PreciosActualizados } from '@efe/shared/schemas';
import request from 'supertest';
import {
  FuentePreciosON,
  type FuentePreciosDePrueba,
} from '../src/modules/obligaciones/precios/fuente-precios';
import { PreciosAutomaticosService } from '../src/modules/obligaciones/precios/precios-automaticos.service';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

const SECRETO = 'secreto-de-jobs-para-los-e2e-de-efe-plataforma';
// Martes hábil (pasado) a las 14 h de Buenos Aires, y el mismo día a las 20 h (mercado cerrado).
const EN_HORARIO = new Date('2026-12-22T14:00:00-03:00');
const FUERA_DE_HORARIO = new Date('2026-12-22T20:00:00-03:00');

describe('Actualización automática de precios de ON (e2e)', () => {
  let t: AppDePrueba;
  let fuente: FuentePreciosDePrueba;
  let servicio: PreciosAutomaticosService;
  let admin: UsuarioDePrueba;
  let premium: UsuarioDePrueba;
  let free: UsuarioDePrueba;
  let emisorId: string;
  const marca = `PA${String(Date.now()).slice(-5)}`;
  const tickerUsd = `${marca}AO`; // se busca como ${marca}AD (dólar MEP)
  const tickerArs = `${marca}BO`;
  const tickerLinked = `${marca}CO`;
  const ids: Record<string, string> = {};
  const dia = hoy(undefined, EN_HORARIO);

  const crearON = async (ticker: string, monedaEmision: 'USD' | 'ARS' | 'DOLAR_LINKED') => {
    const o = await t.prisma.obligacionNegociable.create({
      data: {
        ticker,
        nombre: `${marca} ${ticker}`,
        emisorId,
        monedaEmision,
        ley: 'ARGENTINA',
        fechaVencimiento: new Date(`${sumarDias(hoy(), 400)}T00:00:00Z`),
        tasaAnual: '8',
        tipoTasa: 'FIJA',
        frecuencia: 'SEMESTRAL',
        amortizacion: 'Al vencimiento',
        publicada: true,
        flujos: {
          create: [
            {
              fecha: new Date(`${sumarDias(hoy(), 400)}T00:00:00Z`),
              interes: '4',
              amortizacion: '100',
            },
          ],
        },
      },
    });
    ids[ticker] = o.id;
  };

  const estadoAdmin = async () =>
    (
      await request(t.server)
        .get('/api/v1/admin/ons/precios-automaticos')
        .set('Authorization', admin.auth)
        .expect(200)
    ).body as EstadoPreciosAutomaticos;

  const precios = async (ticker: string) =>
    (
      (
        await request(t.server)
          .get(`/api/v1/admin/ons/${ids[ticker]}`)
          .set('Authorization', admin.auth)
          .expect(200)
      ).body as ONAdmin
    ).precios;

  const prender = (activo: boolean) =>
    request(t.server)
      .put('/api/v1/admin/ons/precios-automaticos')
      .set('Authorization', admin.auth)
      .send({ activo })
      .expect(200);

  beforeAll(async () => {
    process.env.JOBS_SECRET = SECRETO;
    t = await crearAppDePrueba();
    fuente = t.app.get(FuentePreciosON) as FuentePreciosDePrueba;
    servicio = t.app.get(PreciosAutomaticosService);
    admin = await crearUsuario(t.server, 'precios-admin');
    premium = await crearUsuario(t.server, 'precios-premium');
    free = await crearUsuario(t.server, 'precios-free');
    await t.prisma.usuario.update({
      where: { id: admin.id },
      data: { rol: 'ADMIN', plan: 'PREMIUM' },
    });
    await t.prisma.usuario.update({ where: { id: premium.id }, data: { plan: 'PREMIUM' } });
    emisorId = (await t.prisma.emisor.create({ data: { nombre: `${marca} Emisor` } })).id;
    await crearON(tickerUsd, 'USD');
    await crearON(tickerArs, 'ARS');
    await crearON(tickerLinked, 'DOLAR_LINKED');
    await t.prisma.actualizacionPreciosON.deleteMany({});
    await t.prisma.configPreciosON.deleteMany({});
  });

  afterAll(async () => {
    await t.prisma.obligacionNegociable.deleteMany({ where: { emisorId } });
    await t.prisma.emisor.delete({ where: { id: emisorId } });
    await t.prisma.actualizacionPreciosON.deleteMany({});
    await t.prisma.configPreciosON.deleteMany({});
    await borrarUsuarios(t.prisma, [admin, premium, free]);
    await t.app.close();
  });

  beforeEach(() => fuente.limpiar());

  it('solo los admins ven y tocan el interruptor', async () => {
    await request(t.server)
      .get('/api/v1/admin/ons/precios-automaticos')
      .set('Authorization', premium.auth)
      .expect(403);
    await request(t.server)
      .put('/api/v1/admin/ons/precios-automaticos')
      .set('Authorization', premium.auth)
      .send({ activo: true })
      .expect(403);
    await request(t.server)
      .post('/api/v1/admin/ons/precios-automaticos/ahora')
      .set('Authorization', premium.auth)
      .expect(403);
  });

  it('arranca apagada, sin actualizaciones y con la fuente de prueba conectada', async () => {
    const e = await estadoAdmin();
    expect(e).toMatchObject({
      activo: false,
      fuenteConfigurada: true,
      fuente: 'Fuente de prueba',
      intervaloMinutos: 20,
      apertura: '10:30',
      cierre: '17:00',
      ultimaActualizacion: null,
      ultimoIntento: null,
    });
  });

  it('apagada, el job no hace nada; el interruptor se guarda', async () => {
    fuente.cotizaciones = [{ especie: `${marca}AD`, precio: '95.5' }];
    expect(await servicio.actualizarProgramado(EN_HORARIO)).toEqual({ omitida: 'apagada' });
    expect((await prender(true)).body).toMatchObject({ activo: true });
    expect((await estadoAdmin()).activo).toBe(true);
  });

  it('fuera de horario no hace nada', async () => {
    fuente.cotizaciones = [{ especie: `${marca}AD`, precio: '95.5' }];
    expect(await servicio.actualizarProgramado(FUERA_DE_HORARIO)).toEqual({
      omitida: 'fuera-de-horario',
    });
    expect(await precios(tickerUsd)).toHaveLength(0);
  });

  it('en horario guarda los precios por especie y deja registrada la actualización', async () => {
    fuente.cotizaciones = [
      { especie: `${marca}AD`, precio: '95.5', montoOperado: '39430.52' }, // ON en dólares por su especie D
      { especie: `${marca}AO`, precio: '120000', montoOperado: '85120300.5' }, // en pesos: solo su volumen
      { especie: tickerArs, precio: '101.25' },
      { especie: tickerLinked, precio: '99' }, // dólar linked: se carga a mano
      { especie: 'OTRAXD', precio: '80' }, // no es de EFE
    ];
    expect(await servicio.actualizarProgramado(EN_HORARIO)).toEqual({
      omitida: null,
      estado: 'OK',
      actualizadas: 2,
    });
    const [usd] = await precios(tickerUsd);
    expect(usd).toMatchObject({
      precio: '95.50',
      montoOperado: '39430.52',
      montoOperadoPesos: '85120300.50',
      moneda: 'USD',
      fecha: dia,
      fuente: 'Fuente de prueba',
    });
    expect((await precios(tickerArs))[0]).toMatchObject({
      precio: '101.25',
      montoOperado: null,
      moneda: 'ARS',
    });
    expect(await precios(tickerLinked)).toHaveLength(0);

    const e = await estadoAdmin();
    expect(e.ultimaActualizacion).toMatchObject({
      origen: 'AUTOMATICA',
      estado: 'OK',
      actualizadas: 2,
      en: EN_HORARIO.toISOString(),
    });
    expect(e.ultimoIntento?.en).toBe(EN_HORARIO.toISOString());
  });

  it('la siguiente corrida del día pisa el precio, no agrega otro', async () => {
    fuente.cotizaciones = [{ especie: `${marca}AD`, precio: '96' }];
    const despues = new Date(EN_HORARIO.getTime() + 20 * 60_000);
    await servicio.actualizarProgramado(despues);
    const lista = await precios(tickerUsd);
    expect(lista).toHaveLength(1);
    expect(lista[0]!.precio).toBe('96.00');
  });

  it('descarta precios absurdos para una ON en dólares', async () => {
    fuente.cotizaciones = [{ especie: `${marca}AD`, precio: '4.2' }];
    const r = await servicio.actualizarProgramado(new Date(EN_HORARIO.getTime() + 40 * 60_000));
    expect(r).toMatchObject({ estado: 'SIN_DATOS', actualizadas: 0 });
    expect((await precios(tickerUsd))[0]!.precio).toBe('96.00');
  });

  it('si la fuente falla queda el error, sin tocar la última actualización buena', async () => {
    const antes = (await estadoAdmin()).ultimaActualizacion;
    fuente.error = new Error('La fuente no respondió');
    const r = await servicio.actualizarProgramado(new Date(EN_HORARIO.getTime() + 60 * 60_000));
    expect(r).toMatchObject({ estado: 'ERROR', actualizadas: 0 });
    const e = await estadoAdmin();
    expect(e.ultimoIntento).toMatchObject({ estado: 'ERROR', error: 'La fuente no respondió' });
    expect(e.ultimaActualizacion).toEqual(antes);
  });

  it('la carga manual sigue andando, queda como última y gana hasta la siguiente automática', async () => {
    await request(t.server)
      .post('/api/v1/admin/ons/precios')
      .set('Authorization', admin.auth)
      .send({ fecha: dia, precios: [{ onId: ids[tickerUsd], precio: '97.10' }] })
      .expect(201);
    const e = await estadoAdmin();
    expect(e.ultimaActualizacion).toMatchObject({ origen: 'MANUAL', actualizadas: 1 });

    const ficha = await request(t.server)
      .get(`/api/v1/ons/${tickerUsd}`)
      .set('Authorization', premium.auth)
      .expect(200);
    expect((ficha.body as { precio: { precio: string } }).precio.precio).toBe('97.10');
  });

  it('"Actualizar ahora" usa la fuente aunque esté apagada', async () => {
    await prender(false);
    fuente.cotizaciones = [{ especie: `${marca}AD`, precio: '98' }];
    const r = await request(t.server)
      .post('/api/v1/admin/ons/precios-automaticos/ahora')
      .set('Authorization', admin.auth)
      .expect(200);
    expect((r.body as EstadoPreciosAutomaticos).ultimaActualizacion).toMatchObject({
      origen: 'AUTOMATICA',
      actualizadas: 1,
    });
  });

  it('el usuario Premium ve cuándo fue la última actualización; el Free no', async () => {
    const r = await request(t.server)
      .get('/api/v1/ons/precios-actualizados')
      .set('Authorization', premium.auth)
      .expect(200);
    expect((r.body as PreciosActualizados).ultimaActualizacion).toMatchObject({
      origen: 'AUTOMATICA',
      fuente: 'Fuente de prueba',
    });
    await request(t.server)
      .get('/api/v1/ons/precios-actualizados')
      .set('Authorization', free.auth)
      .expect(403);
  });

  it('trae la tabla pública de IOL como texto para el pegado (solo admins)', async () => {
    const html =
      '<table><tr><th>Símbolo</th><th>Último Operado</th></tr>' +
      `<tr><td><b>${marca}AD</b> Empresa</td><td>99,75</td></tr></table>`;
    const espia = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(html, { status: 200 }));
    try {
      await request(t.server)
        .get('/api/v1/admin/ons/precios/iol')
        .set('Authorization', premium.auth)
        .expect(403);
      const r = await request(t.server)
        .get('/api/v1/admin/ons/precios/iol')
        .set('Authorization', admin.auth)
        .expect(200);
      expect(r.body).toMatchObject({
        fuente: 'IOL (tabla pública)',
        texto: `Símbolo\tÚltimo Operado\n${marca}AD Empresa\t99,75`,
        filas: 2,
      });

      espia.mockResolvedValue(new Response('', { status: 503 }));
      const caida = await request(t.server)
        .get('/api/v1/admin/ons/precios/iol')
        .set('Authorization', admin.auth)
        .expect(502);
      expect(caida.body).toMatchObject({ error: { code: 'IOL_NO_RESPONDE' } });
    } finally {
      espia.mockRestore();
    }
  });

  it('el job programado responde por HTTP con el secreto', async () => {
    await prender(false);
    const r = await request(t.server)
      .post('/api/v1/internal/jobs/precios-ons')
      .set('X-Jobs-Secret', SECRETO)
      .expect(200);
    expect(r.body).toMatchObject({ job: 'precios-ons', omitida: 'apagada' });
  });
});
