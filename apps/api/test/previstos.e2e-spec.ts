import { hoy, periodoDe, sumarPeriodos } from '@efe/shared/fechas';
import { resumenDelPeriodo } from '@efe/shared/tarjetas';
import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

interface ItemRes {
  clave: string;
  origen: 'FIJO' | 'CUOTA';
  fecha: string;
  porVenir: boolean;
  tipo: string;
  monto: string;
  descripcion: string;
  categoria: { id: string } | null;
  cuota: { numero: number; cantidadCuotas: number; tarjeta: { id: string } } | null;
}

/**
 * "Por venir": fijos que todavía no se cargaron y cuotas de tarjeta del mes. Se usa un mes
 * dos meses adelante (siempre futuro) y otro pasado.
 */
describe('Previstos y totales por venir (e2e)', () => {
  let t: AppDePrueba;
  let a: UsuarioDePrueba;
  let b: UsuarioDePrueba;
  let tarjeta: string;
  let catVivienda: string;

  const hoyAr = hoy();
  const periodoHoy = periodoDe(hoyAr);
  const futuro = sumarPeriodos(periodoHoy, 2);
  const config = { diaCierre: 25, diaVencimiento: 5 };

  const api = (u: UsuarioDePrueba) => ({
    get: (ruta: string) => request(t.server).get(`/api/v1${ruta}`).set('Authorization', u.auth),
    post: (ruta: string, body: object) =>
      request(t.server).post(`/api/v1${ruta}`).set('Authorization', u.auth).send(body),
  });
  const previstos = async (u: UsuarioDePrueba, periodo: string) =>
    (await api(u).get(`/resumen/previstos?periodo=${periodo}`).expect(200)).body as {
      periodo: string;
      items: ItemRes[];
    };

  beforeAll(async () => {
    t = await crearAppDePrueba();
    a = await crearUsuario(t.server, 'prev-a');
    b = await crearUsuario(t.server, 'prev-b');
    const cats = await t.prisma.categoria.findMany({ where: { usuarioId: a.id } });
    catVivienda = cats.find((c) => c.nombre === 'Vivienda')!.id;
    const catSueldo = cats.find((c) => c.nombre === 'Sueldo')!.id;

    await api(a)
      .post('/recurrencias', {
        categoriaId: catSueldo,
        tipo: 'INGRESO',
        monto: '1000',
        descripcion: 'Sueldo',
        diaDelMes: 10,
        desde: `${sumarPeriodos(periodoHoy, 1)}-01`,
      })
      .expect(201);
    await api(a)
      .post('/recurrencias', {
        categoriaId: catVivienda,
        tipo: 'GASTO',
        monto: '300',
        descripcion: 'Alquiler',
        diaDelMes: 15,
        desde: `${sumarPeriodos(periodoHoy, 1)}-01`,
      })
      .expect(201);

    tarjeta = (
      (
        await api(a)
          .post('/tarjetas', { nombre: 'Visa', ...config })
          .expect(201)
      ).body as {
        id: string;
      }
    ).id;
    // Compra en el mes anterior al futuro, antes del cierre: su cuota cae en el resumen `futuro`.
    await api(a)
      .post('/tarjetas/compras', {
        tarjetaId: tarjeta,
        categoriaId: catVivienda,
        descripcion: 'Heladera',
        fecha: `${sumarPeriodos(futuro, -1)}-10`,
        montoTotal: '200',
        cantidadCuotas: 2,
      })
      .expect(201);
  });

  afterAll(async () => {
    await borrarUsuarios(t.prisma, [a, b]);
    await t.app.close();
  });

  it('lista los fijos por venir y las cuotas del mes, por fecha', async () => {
    const cuotaDb = await t.prisma.cuota.findFirstOrThrow({
      where: { usuarioId: a.id, periodoResumen: futuro },
    });
    const vencimiento = resumenDelPeriodo(futuro, config).fechaVencimiento;

    const r = await previstos(a, futuro);
    expect(r.periodo).toBe(futuro);
    expect(r.items.map((i) => [i.origen, i.descripcion, i.fecha, i.porVenir, i.monto])).toEqual(
      [
        ['CUOTA', 'Heladera', vencimiento, true, '100.00'],
        ['FIJO', 'Sueldo', `${futuro}-10`, true, '1000.00'],
        ['FIJO', 'Alquiler', `${futuro}-15`, true, '300.00'],
      ].sort((x, y) => ((x[2] as string) < (y[2] as string) ? -1 : 1)),
    );
    const cuota = r.items.find((i) => i.origen === 'CUOTA')!;
    expect(cuota.clave).toBe(`cuota-${cuotaDb.id}`);
    expect(cuota.cuota).toMatchObject({ numero: cuotaDb.numero, cantidadCuotas: 2 });
    expect(cuota.cuota!.tarjeta.id).toBe(tarjeta);
  });

  it('el resumen del mes suma lo por venir y lo informa aparte', async () => {
    const res = await api(a).get(`/resumen/mensual?periodo=${futuro}`).expect(200);
    const ars = (res.body as { monedas: Record<string, unknown>[] }).monedas[0]!;
    expect(ars).toMatchObject({
      moneda: 'ARS',
      ingresos: '1000.00',
      ingresosPorVenir: '1000.00',
      gastos: '400.00',
      gastosPorVenir: '400.00',
      gastosTarjeta: '100.00',
      gastosMovimientos: '0.00',
      saldo: '600.00',
    });
    expect(ars.porCategoria).toEqual([
      expect.objectContaining({ categoriaId: catVivienda, total: '400.00' }),
    ]);
  });

  it('meses pasados: sin fijos por venir', async () => {
    const r = await previstos(a, sumarPeriodos(periodoHoy, -1));
    expect(r.items.filter((i) => i.origen === 'FIJO')).toEqual([]);
  });

  it('aislamiento: el otro usuario no ve nada', async () => {
    expect((await previstos(b, futuro)).items).toEqual([]);
    const res = await api(b).get(`/resumen/mensual?periodo=${futuro}`).expect(200);
    expect((res.body as { monedas: unknown[] }).monedas).toEqual([]);
  });

  it('valida el período', async () => {
    await api(a).get('/resumen/previstos').expect(400);
    await api(a).get('/resumen/previstos?periodo=2026-13').expect(400);
  });
});
