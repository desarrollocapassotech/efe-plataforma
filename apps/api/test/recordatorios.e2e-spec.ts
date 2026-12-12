import { hoy } from '@efe/shared/fechas';
import request from 'supertest';
import { EnviadorPush, type EnviadorPushDePrueba } from '../src/common/push/enviador-push';
import { RecordatoriosService } from '../src/modules/recordatorios/recordatorios.service';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

const SECRETO = 'secreto-de-jobs-para-los-e2e-de-efe-plataforma';

describe('Recordatorios por push (e2e)', () => {
  let t: AppDePrueba;
  let push: EnviadorPushDePrueba;
  let recordatorios: RecordatoriosService;
  const usuarios: UsuarioDePrueba[] = [];

  const api = (u: UsuarioDePrueba) => ({
    get: (r: string) => request(t.server).get(`/api/v1${r}`).set('Authorization', u.auth),
    post: (r: string, body: object = {}) =>
      request(t.server).post(`/api/v1${r}`).set('Authorization', u.auth).send(body),
    patch: (r: string, body: object = {}) =>
      request(t.server).patch(`/api/v1${r}`).set('Authorization', u.auth).send(body),
    delete: (r: string, body: object = {}) =>
      request(t.server).delete(`/api/v1${r}`).set('Authorization', u.auth).send(body),
  });

  /** Usuario nuevo con un dispositivo propio y una cuenta para cargar movimientos. */
  const nuevo = async (prefijo: string) => {
    const u = await crearUsuario(t.server, prefijo);
    usuarios.push(u);
    const token = `token-${u.firebaseUid}-xxxxxxxxxxxxxxxx`;
    await api(u).post('/me/dispositivos', { token }).expect(204);
    const cuenta = await api(u).post('/cuentas', { nombre: 'Banco' }).expect(201);
    return { u, token, cuentaId: (cuenta.body as { id: string }).id };
  };
  const recibio = (token: string) => push.enviados.filter((e) => e.tokens.includes(token));

  beforeAll(async () => {
    process.env.JOBS_SECRET = SECRETO;
    t = await crearAppDePrueba();
    push = t.app.get(EnviadorPush) as EnviadorPushDePrueba;
    recordatorios = t.app.get(RecordatoriosService);
  });

  afterAll(async () => {
    await borrarUsuarios(t.prisma, usuarios);
    await t.app.close();
  });

  beforeEach(() => push.limpiar());

  it('registra, reasigna y quita dispositivos; valida el token', async () => {
    const a = await crearUsuario(t.server, 'push-disp-a');
    const b = await crearUsuario(t.server, 'push-disp-b');
    usuarios.push(a, b);
    const token = `token-compartido-${a.firebaseUid}`;
    await api(a).post('/me/dispositivos', {}).expect(400);
    await api(a).post('/me/dispositivos', { token: 'corto' }).expect(400);
    await api(a).post('/me/dispositivos', { token, extra: 1 }).expect(400);
    await api(a).post('/me/dispositivos', { token }).expect(204);
    await api(a).post('/me/dispositivos', { token }).expect(204); // idempotente
    expect(await t.prisma.dispositivoPush.count({ where: { token, usuarioId: a.id } })).toBe(1);

    // B no puede quitar el dispositivo de A.
    await api(b).delete('/me/dispositivos', { token }).expect(204);
    expect(await t.prisma.dispositivoPush.count({ where: { token, usuarioId: a.id } })).toBe(1);

    // El mismo navegador con otra sesión: el token pasa a B.
    await api(b).post('/me/dispositivos', { token }).expect(204);
    expect(await t.prisma.dispositivoPush.findUnique({ where: { token } })).toMatchObject({
      usuarioId: b.id,
    });
    await api(b).delete('/me/dispositivos', { token }).expect(204);
    expect(await t.prisma.dispositivoPush.count({ where: { token } })).toBe(0);
    await request(t.server).post('/api/v1/me/dispositivos').send({ token }).expect(401);
  });

  it('las preferencias se leen y se cambian en /me', async () => {
    const u = await crearUsuario(t.server, 'push-pref');
    usuarios.push(u);
    const me = (await api(u).get('/me').expect(200)).body as Record<string, unknown>;
    expect(me).toMatchObject({
      recordatorioGastos: true,
      recordatorioIngresos: true,
      recordatorioObjetivos: true,
    });
    const r = await api(u).patch('/me', { recordatorioGastos: false }).expect(200);
    expect(r.body).toMatchObject({ recordatorioGastos: false, recordatorioIngresos: true });
    await api(u).patch('/me', { recordatorioGastos: 'no' }).expect(400);
  });

  it('gastos: solo a quien no cargó ningún gasto hoy (los fijos automáticos no cuentan)', async () => {
    const sinNada = await nuevo('push-g-nada');
    const conGasto = await nuevo('push-g-gasto');
    const conCompra = await nuevo('push-g-compra');
    const soloFijo = await nuevo('push-g-fijo');
    const apagado = await nuevo('push-g-off');
    const conIngreso = await nuevo('push-g-ingreso');

    const gasto = { tipo: 'GASTO', monto: '100', fecha: hoy() };
    await api(conGasto.u)
      .post('/movimientos', { ...gasto, cuentaId: conGasto.cuentaId })
      .expect(201);
    const tarjeta = await api(conCompra.u)
      .post('/tarjetas', { nombre: 'Visa', diaCierre: 25, diaVencimiento: 5 })
      .expect(201);
    await api(conCompra.u)
      .post('/tarjetas/compras', {
        tarjetaId: (tarjeta.body as { id: string }).id,
        descripcion: 'Super',
        fecha: hoy(),
        montoTotal: '300',
      })
      .expect(201);
    const fijo = await api(soloFijo.u)
      .post('/movimientos', { ...gasto, cuentaId: soloFijo.cuentaId })
      .expect(201);
    const rec = await api(soloFijo.u)
      .post('/recurrencias', {
        cuentaId: soloFijo.cuentaId,
        tipo: 'GASTO',
        monto: '100',
        descripcion: 'Alquiler',
        diaDelMes: 28,
        desde: '2030-01-01',
      })
      .expect(201);
    await t.prisma.movimiento.update({
      where: { id: (fijo.body as { id: string }).id },
      data: { recurrenciaId: (rec.body as { id: string }).id },
    });
    await api(apagado.u).patch('/me', { recordatorioGastos: false }).expect(200);
    await api(conIngreso.u)
      .post('/movimientos', {
        tipo: 'INGRESO',
        monto: '100',
        fecha: hoy(),
        cuentaId: conIngreso.cuentaId,
      })
      .expect(201);

    const r = await recordatorios.gastos();
    expect(r.enviados).toBeGreaterThanOrEqual(3);
    for (const x of [sinNada, soloFijo, conIngreso]) {
      expect(recibio(x.token)).toEqual([
        expect.objectContaining({
          mensaje: expect.objectContaining({
            titulo: '¿Cargaste tus gastos de hoy?',
            url: '/movimientos',
          }),
        }),
      ]);
    }
    for (const x of [conGasto, conCompra, apagado]) expect(recibio(x.token)).toEqual([]);
  });

  it('borra los tokens vencidos', async () => {
    const x = await nuevo('push-invalido');
    const vencido = `invalido-${x.u.firebaseUid}-xxxxxxxx`;
    await api(x.u).post('/me/dispositivos', { token: vencido }).expect(204);
    await recordatorios.gastos();
    expect(recibio(x.token)).toHaveLength(1);
    expect(await t.prisma.dispositivoPush.count({ where: { token: vencido } })).toBe(0);
    expect(await t.prisma.dispositivoPush.count({ where: { token: x.token } })).toBe(1);
  });

  it('día 5: ingresos a quien no los cargó; objetivos al día siguiente de cargarlos, una vez por mes', async () => {
    // Un mes futuro, así ningún otro usuario de la base de tests tiene ingresos ahí.
    const dia5 = new Date('2030-03-05T13:00:00Z'); // 10 h en Argentina
    const sinIngresos = await nuevo('push-m-sin');
    const conIngresos = await nuevo('push-m-con');
    const ingresoDeHoy = await nuevo('push-m-hoy');
    const sinObjetivos = await nuevo('push-m-sinobj');

    const ingreso = { tipo: 'INGRESO', monto: '1000', fecha: '2030-03-02' };
    for (const x of [conIngresos, ingresoDeHoy, sinObjetivos]) {
      await api(x.u)
        .post('/movimientos', { ...ingreso, cuentaId: x.cuentaId })
        .expect(201);
    }
    // El de "hoy" se cargó el mismo 5: el de objetivos le llega recién mañana.
    await t.prisma.movimiento.updateMany({
      where: { usuarioId: ingresoDeHoy.u.id },
      data: { creadoEn: new Date('2030-03-05T12:00:00Z') },
    });
    for (const x of [sinIngresos, conIngresos, ingresoDeHoy]) {
      await api(x.u).post('/objetivos', { nombre: 'Viaje' }).expect(201);
      await api(x.u).post('/objetivos', { nombre: 'Auto' }).expect(201);
    }

    const r = await recordatorios.matutinos(dia5);
    expect(r.ingresos?.enviados).toBeGreaterThanOrEqual(1);
    expect(recibio(sinIngresos.token).map((e) => e.mensaje.titulo)).toEqual([
      'Cargá tus ingresos de marzo',
    ]);
    expect(recibio(conIngresos.token).map((e) => e.mensaje)).toEqual([
      expect.objectContaining({
        titulo: 'Tus objetivos de marzo',
        cuerpo:
          'Arrancó marzo y tenés 2 objetivos en marcha. Mirá cuánto te toca aportar este mes.',
        url: '/objetivos',
      }),
    ]);
    expect(recibio(ingresoDeHoy.token)).toEqual([]);
    expect(recibio(sinObjetivos.token)).toEqual([]);

    // Al día siguiente: sin ingresos (no es día 5) y el de objetivos solo al que faltaba.
    push.limpiar();
    const dia6 = await recordatorios.matutinos(new Date('2030-03-06T13:00:00Z'));
    expect(dia6.ingresos).toBeNull();
    expect(recibio(sinIngresos.token)).toEqual([]);
    expect(recibio(conIngresos.token)).toEqual([]);
    expect(recibio(ingresoDeHoy.token)).toHaveLength(1);
  });

  it('los jobs se disparan por HTTP con el secreto', async () => {
    await request(t.server)
      .post('/api/v1/internal/jobs/recordatorio-gastos')
      .set('X-Jobs-Secret', SECRETO)
      .expect(200);
    const r = await request(t.server)
      .post('/api/v1/internal/jobs/recordatorios-matutinos')
      .set('X-Jobs-Secret', SECRETO)
      .expect(200);
    expect(r.body).toMatchObject({ job: 'recordatorios-matutinos', objetivos: expect.any(Object) });
    await request(t.server).post('/api/v1/internal/jobs/recordatorio-gastos').expect(401);
  });
});
