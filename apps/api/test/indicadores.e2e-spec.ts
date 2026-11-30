import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hoy, sumarDias } from '@efe/shared/fechas';
import { brecha, inflacionAcumulada, inflacionDesdeIndices } from '@efe/shared/indicadores';
import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  fecha,
  type UsuarioDePrueba,
} from './helpers';

const SECRETO = 'secreto-de-jobs-para-los-e2e-de-efe-plataforma';
const fixture = (nombre: string): unknown =>
  JSON.parse(readFileSync(resolve(__dirname, 'fixtures/indicadores', nombre), 'utf8'));
const responder = (cuerpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(cuerpo), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

/** Fuentes externas simuladas con respuestas reales guardadas. `caidas` responde 503. */
function simularFuentes(caidas: string[] = []) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation((entrada) => {
    const url = String(entrada);
    if (caidas.some((c) => url.includes(c))) return responder({ error: 'caída' }, 503);
    if (url.startsWith('https://dolarapi.com/v1/dolares'))
      return responder(fixture('dolarapi-dolares.json'));
    if (url.includes('apis.datos.gob.ar')) return responder(fixture('series-ipc-niveles.json'));
    if (url.includes('finanzas/indices/inflacion'))
      return responder(fixture('argentinadatos-inflacion.json'));
    if (url.includes('cotizaciones/dolares/')) {
      const casa = url.split('/').at(-1)!;
      // Histórico relativo a hoy: uno fuera de los 90 días y dos adentro.
      return responder(
        [-100, -10, -1].map((d) => ({
          casa,
          compra: 1000 + d,
          venta: 1100 + d,
          fecha: sumarDias(hoy(), d),
        })),
      );
    }
    throw new Error(`fetch inesperado en el test: ${url}`);
  });
}

/** IPC mensual esperado a partir de los niveles del fixture (mismo cálculo de @efe/shared). */
function ipcEsperado() {
  const { data } = fixture('series-ipc-niveles.json') as { data: [string, number][] };
  return data.slice(1).map(([f, v], i) => ({
    periodo: f.slice(0, 7),
    valor: inflacionDesdeIndices(String(v), String(data[i]![1])),
  }));
}

describe('Indicadores (e2e)', () => {
  let t: AppDePrueba;
  let usuario: UsuarioDePrueba;
  let admin: UsuarioDePrueba;

  const job = (nombre = 'indicadores') =>
    request(t.server)
      .post(`/api/v1/internal/jobs/${nombre}`)
      .set('X-Jobs-Secret', SECRETO)
      .expect(200);
  const panel = async () => (await request(t.server).get('/api/v1/indicadores').expect(200)).body;

  beforeAll(async () => {
    process.env.JOBS_SECRET = SECRETO;
    t = await crearAppDePrueba();
    // La tabla es global (no por usuario): en la base de tests arranca vacía.
    await t.prisma.indicador.deleteMany({});
    usuario = await crearUsuario(t.server, 'ind-usuario');
    admin = await crearUsuario(t.server, 'ind-admin');
    await t.prisma.usuario.update({ where: { id: admin.id }, data: { rol: 'ADMIN' } });
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await t.prisma.indicador.deleteMany({});
    await t.prisma.auditoria.deleteMany({ where: { actorId: admin.id } });
    await borrarUsuarios(t.prisma, [usuario, admin]);
    await t.app.close();
  });

  it('el panel es público y sin datos devuelve todo en null', async () => {
    const p = await panel();
    expect(p.dolares.map((d: { casa: string }) => d.casa)).toEqual(['oficial', 'mep', 'ccl']);
    expect(p.dolares.every((d: { venta: unknown }) => d.venta === null)).toBe(true);
    expect(p.inflacion).toEqual({ mensual: null, acumuladoAnio: null });
  });

  it('el job guarda dólares (DolarApi) e IPC (Series de Tiempo) y el panel calcula brecha e inflación', async () => {
    simularFuentes();
    const res = await job();
    expect(res.body).toMatchObject({ job: 'indicadores', guardados: 18, manualesRespetados: 0 });
    expect(res.body.proveedores.every((p: { ok: boolean }) => p.ok)).toBe(true);

    // Un día anterior para la variación diaria.
    await t.prisma.indicador.create({
      data: {
        codigo: 'DOLAR_MEP_VENTA',
        fecha: fecha('2026-11-26'),
        valor: '1650',
        fuente: 'DolarApi (dolarhoy.com)',
      },
    });
    await job(); // invalida el cache

    const p = await panel();
    const [oficial, mep, ccl] = p.dolares;
    expect(oficial).toMatchObject({
      casa: 'oficial',
      nombre: 'Oficial',
      venta: {
        valor: '1625',
        fecha: '2026-11-27',
        fuente: 'DolarApi (dolarhoy.com)',
        urlFuente: 'https://dolarapi.com',
      },
      compra: { valor: '1575' },
      brecha: null,
    });
    expect(mep).toMatchObject({
      venta: { valor: '1663' },
      brecha: brecha('1663', '1625'),
      variacionVenta: '0.79', // (1663 − 1650) / 1650
    });
    expect(ccl.brecha).toBe('7.97');

    const ipc = ipcEsperado();
    const octubre = ipc.at(-1)!;
    const septiembre = ipc.at(-2)!;
    expect(p.inflacion.mensual).toMatchObject({
      valor: octubre.valor,
      periodo: '2026-10',
      fecha: '2026-10-01',
      fuente: 'INDEC vía datos.gob.ar',
    });
    expect(p.inflacion.mensual.diferenciaPuntos).toBe(
      (Number(octubre.valor) - Number(septiembre.valor)).toFixed(2),
    );
    const delAnio = ipc.filter((m) => m.periodo.startsWith('2026'));
    expect(p.inflacion.acumuladoAnio).toEqual({
      valor: inflacionAcumulada(delAnio.map((m) => m.valor)),
      anio: 2026,
      hasta: '2026-10',
      meses: 10,
    });
  });

  it('cache de 5 minutos: un cambio directo en la base no se ve hasta invalidar', async () => {
    await t.prisma.indicador.update({
      where: { codigo_fecha: { codigo: 'DOLAR_OFICIAL_VENTA', fecha: fecha('2026-11-27') } },
      data: { valor: '9999' },
    });
    expect((await panel()).dolares[0].venta.valor).toBe('1625');
    simularFuentes();
    await job(); // vuelve a 1625 desde la fuente e invalida
    expect((await panel()).dolares[0].venta.valor).toBe('1625');
  });

  it('histórico por código, en orden; código desconocido → 404; rango inválido → 400', async () => {
    const res = await request(t.server)
      .get('/api/v1/indicadores/DOLAR_MEP_VENTA/historico?desde=2026-11-01&hasta=2026-11-30')
      .expect(200);
    expect(res.body).toMatchObject({
      codigo: 'DOLAR_MEP_VENTA',
      desde: '2026-11-01',
      hasta: '2026-11-30',
    });
    expect(
      res.body.puntos.map((x: { fecha: string; valor: string }) => [x.fecha, x.valor]),
    ).toEqual([
      ['2026-11-26', '1650'],
      ['2026-11-27', '1663'],
    ]);
    const ipc = await request(t.server)
      .get('/api/v1/indicadores/IPC_MENSUAL/historico?desde=2026-01-01&hasta=2026-12-31')
      .expect(200);
    expect(ipc.body.puntos).toHaveLength(10);

    expect(
      (await request(t.server).get('/api/v1/indicadores/DOLAR_BLUE_VENTA/historico').expect(404))
        .body.error.code,
    ).toBe('INDICADOR_DESCONOCIDO');
    await request(t.server)
      .get('/api/v1/indicadores/IPC_MENSUAL/historico?desde=2026-12-01&hasta=2026-01-01')
      .expect(400);
  });

  it('si DolarApi está caída el job no falla y se conservan los últimos valores', async () => {
    simularFuentes(['dolarapi.com']);
    const res = await job();
    const dolarapi = res.body.proveedores.find((p: { nombre: string }) => p.nombre === 'DolarApi');
    expect(dolarapi).toMatchObject({
      ok: false,
      valores: 0,
      error: expect.stringMatching(/HTTP 503/),
    });
    expect((await panel()).dolares[1].venta.valor).toBe('1663');
  });

  it('si Series de Tiempo falla, el IPC sale de ArgentinaDatos', async () => {
    simularFuentes(['apis.datos.gob.ar']);
    const res = await job();
    expect(res.body.proveedores.every((p: { ok: boolean }) => p.ok)).toBe(true);
    const octubre = await t.prisma.indicador.findUniqueOrThrow({
      where: { codigo_fecha: { codigo: 'IPC_MENSUAL', fecha: fecha('2026-10-01') } },
    });
    expect(octubre).toMatchObject({ fuente: 'ArgentinaDatos (INDEC)' });
    expect(octubre.valor.toString()).toBe('2.2');
  });

  it('admin: corrige un valor, queda auditado, se ve en el panel y la ingesta no lo pisa', async () => {
    const cuerpo = { codigo: 'DOLAR_MEP_VENTA', fecha: '2026-11-27', valor: '1700.5' };
    // Sin login → 401; usuario común → 403.
    await request(t.server).put('/api/v1/admin/indicadores').send(cuerpo).expect(401);
    expect(
      (
        await request(t.server)
          .put('/api/v1/admin/indicadores')
          .set('Authorization', usuario.auth)
          .send(cuerpo)
          .expect(403)
      ).body.error.code,
    ).toBe('PROHIBIDO');

    const res = await request(t.server)
      .put('/api/v1/admin/indicadores')
      .set('Authorization', admin.auth)
      .send(cuerpo)
      .expect(200);
    expect(res.body).toMatchObject({
      codigo: 'DOLAR_MEP_VENTA',
      fecha: '2026-11-27',
      valor: '1700.5',
      fuente: 'Carga manual EFE',
    });

    const audit = await t.prisma.auditoria.findFirstOrThrow({
      where: { actorId: admin.id, accion: 'admin.corregir_indicador' },
    });
    expect(audit.datos).toMatchObject({
      codigo: 'DOLAR_MEP_VENTA',
      valorAnterior: '1663',
      valorNuevo: '1700.5',
    });

    expect((await panel()).dolares[1].venta).toMatchObject({
      valor: '1700.5',
      fuente: 'Carga manual EFE',
    });

    simularFuentes();
    const ingesta = await job();
    expect(ingesta.body.manualesRespetados).toBe(1);
    expect((await panel()).dolares[1].venta.valor).toBe('1700.5');

    const lista = await request(t.server)
      .get('/api/v1/admin/indicadores?codigo=DOLAR_MEP_VENTA')
      .set('Authorization', admin.auth)
      .expect(200);
    expect(lista.body[0]).toMatchObject({ fecha: '2026-11-27', fuente: 'Carga manual EFE' });

    for (const malo of [
      { ...cuerpo, valor: 'mil' },
      { ...cuerpo, codigo: 'DOLAR_BLUE_VENTA' },
      { ...cuerpo, fecha: '2026-02-30' },
    ]) {
      await request(t.server)
        .put('/api/v1/admin/indicadores')
        .set('Authorization', admin.auth)
        .send(malo)
        .expect(400);
    }
  });

  it('job de carga histórica: solo los últimos 90 días de dólares y el IPC', async () => {
    simularFuentes();
    const res = await job('indicadores-historico');
    expect(res.body.proveedores.every((p: { ok: boolean }) => p.ok)).toBe(true);
    const oficial = await t.prisma.indicador.findMany({
      where: { codigo: 'DOLAR_OFICIAL_VENTA', fuente: 'ArgentinaDatos' },
      orderBy: { fecha: 'asc' },
    });
    expect(oficial.map((o) => o.fecha.toISOString().slice(0, 10))).toEqual([
      sumarDias(hoy(), -10),
      sumarDias(hoy(), -1),
    ]);
  });
});
