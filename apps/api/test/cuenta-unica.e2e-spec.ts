import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

/**
 * "Una sola cuenta" (decisión de producto del 30/11/2026): la web no muestra cuentas ni pide
 * moneda. Cada usuario tiene su cuenta principal en pesos ("Mi plata") y todo lo que se carga
 * sin cuentaId va ahí. Para pagar un resumen en dólares se usa (o se crea) "Mis dólares".
 */
describe('Cuenta única (e2e)', () => {
  let t: AppDePrueba;
  let a: UsuarioDePrueba;
  let b: UsuarioDePrueba;

  const api = (u: UsuarioDePrueba) => ({
    get: (ruta: string) => request(t.server).get(`/api/v1${ruta}`).set('Authorization', u.auth),
    post: (ruta: string, body: object) =>
      request(t.server).post(`/api/v1${ruta}`).set('Authorization', u.auth).send(body),
    patch: (ruta: string, body: object) =>
      request(t.server).patch(`/api/v1${ruta}`).set('Authorization', u.auth).send(body),
  });
  const cuentasDe = async (u: UsuarioDePrueba) =>
    (await api(u).get('/cuentas?incluirArchivadas=true').expect(200)).body as {
      id: string;
      nombre: string;
      moneda: string;
      archivada: boolean;
      saldoActual: string;
    }[];

  beforeAll(async () => {
    t = await crearAppDePrueba();
    a = await crearUsuario(t.server, 'unica-a');
    b = await crearUsuario(t.server, 'unica-b');
  });

  afterAll(async () => {
    await borrarUsuarios(t.prisma, [a, b]);
    await t.app.close();
  });

  it('el usuario nuevo arranca con una sola cuenta: "Mi plata" en pesos', async () => {
    const cuentas = await cuentasDe(a);
    expect(cuentas).toEqual([
      expect.objectContaining({
        nombre: 'Mi plata',
        moneda: 'ARS',
        archivada: false,
        saldoActual: '0.00',
      }),
    ]);
  });

  it('un movimiento sin cuentaId va a "Mi plata" y mueve su saldo', async () => {
    const [miPlata] = await cuentasDe(a);
    const res = await api(a)
      .post('/movimientos', { tipo: 'INGRESO', monto: '1000', fecha: '2026-11-20' })
      .expect(201);
    expect(res.body).toMatchObject({
      moneda: 'ARS',
      cuenta: { id: miPlata!.id, nombre: 'Mi plata' },
    });
    await api(a)
      .post('/movimientos', { tipo: 'GASTO', monto: '250.50', fecha: '2026-11-21' })
      .expect(201);

    const [despues] = await cuentasDe(a);
    expect(despues!.saldoActual).toBe('749.50');
  });

  it('una recurrencia sin cuentaId también usa "Mi plata"', async () => {
    const [miPlata] = await cuentasDe(a);
    const res = await api(a)
      .post('/recurrencias', {
        tipo: 'GASTO',
        monto: '5000',
        descripcion: 'Streaming',
        diaDelMes: 1,
        desde: '2026-11-01',
      })
      .expect(201);
    expect(res.body.cuenta).toMatchObject({ id: miPlata!.id, nombre: 'Mi plata' });
  });

  it('pagar un resumen en dólares sin cuentaId crea "Mis dólares" una sola vez', async () => {
    const tarjeta = await t.prisma.tarjeta.create({
      data: { usuarioId: a.id, nombre: 'Visa', diaCierre: 25, diaVencimiento: 5 },
    });
    const pago = { tarjetaId: tarjeta.id, periodo: '2026-12', moneda: 'USD', fecha: '2026-12-05' };
    const r1 = await api(a)
      .post('/tarjetas/pagos', { ...pago, monto: '30' })
      .expect(201);
    await api(a)
      .post('/tarjetas/pagos', { ...pago, monto: '20' })
      .expect(201);

    const usd = (await cuentasDe(a)).filter((c) => c.moneda === 'USD');
    expect(usd).toEqual([
      expect.objectContaining({ nombre: 'Mis dólares', saldoActual: '-50.00' }),
    ]);
    expect(r1.body.moneda).toBe('USD');
    // Los gastos en pesos siguen yendo a "Mi plata".
    const ars = (await cuentasDe(a)).filter((c) => c.moneda === 'ARS');
    expect(ars.map((c) => c.nombre)).toEqual(['Mi plata']);
  });

  it('si "Mi plata" está archivada, se crea otra al cargar', async () => {
    const [miPlata] = await cuentasDe(b);
    await api(b).patch(`/cuentas/${miPlata!.id}`, { archivada: true }).expect(200);
    const res = await api(b)
      .post('/movimientos', { tipo: 'GASTO', monto: '10', fecha: '2026-11-20' })
      .expect(201);
    expect(res.body.cuenta.id).not.toBe(miPlata!.id);
    expect(res.body.cuenta.nombre).toBe('Mi plata');
    const activas = (await cuentasDe(b)).filter((c) => !c.archivada);
    expect(activas).toHaveLength(1);
  });

  it('se puede seguir eligiendo una cuenta explícita (usuarios con datos viejos)', async () => {
    const banco = await t.prisma.cuenta.create({
      data: { usuarioId: a.id, nombre: 'Banco', moneda: 'ARS' },
    });
    const res = await api(a)
      .post('/movimientos', { cuentaId: banco.id, tipo: 'GASTO', monto: '1', fecha: '2026-11-22' })
      .expect(201);
    expect(res.body.cuenta.nombre).toBe('Banco');
    // La de otro usuario sigue dando 404.
    const [deB] = (await cuentasDe(b)).filter((c) => !c.archivada);
    await api(a)
      .post('/movimientos', { cuentaId: deB!.id, tipo: 'GASTO', monto: '1', fecha: '2026-11-22' })
      .expect(404);
  });
});
