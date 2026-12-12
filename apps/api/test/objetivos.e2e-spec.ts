import { hoy, periodoDe, sumarPeriodos } from '@efe/shared/fechas';
import { calcularAvance } from '@efe/shared/objetivos';
import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

interface ObjetivoRes {
  id: string;
  nombre: string;
  estado: string;
  montoObjetivo: string;
  avance: { acumulado: string; porcentaje: string; faltante: string; enCamino: boolean };
  aportadoEsteMes?: string;
  aportes?: { id: string; monto: string; fecha: string }[];
}

describe('Objetivos (e2e)', () => {
  let t: AppDePrueba;
  let a: UsuarioDePrueba;
  let b: UsuarioDePrueba;
  let viaje: string;

  const hoyAr = hoy();
  const fechaObjetivo = `${sumarPeriodos(periodoDe(hoyAr), 6)}-15`;
  const haceUnAnio = `${sumarPeriodos(periodoDe(hoyAr), -12)}-10`;

  const api = (u: UsuarioDePrueba) => ({
    get: (ruta: string) => request(t.server).get(`/api/v1${ruta}`).set('Authorization', u.auth),
    post: (ruta: string, body: object) =>
      request(t.server).post(`/api/v1${ruta}`).set('Authorization', u.auth).send(body),
    patch: (ruta: string, body: object) =>
      request(t.server).patch(`/api/v1${ruta}`).set('Authorization', u.auth).send(body),
    delete: (ruta: string) =>
      request(t.server).delete(`/api/v1${ruta}`).set('Authorization', u.auth),
  });
  const codigo = (r: request.Response) => (r.body as { error: { code: string } }).error.code;

  beforeAll(async () => {
    t = await crearAppDePrueba();
    a = await crearUsuario(t.server, 'objetivos-a');
    b = await crearUsuario(t.server, 'objetivos-b');
  });

  afterAll(async () => {
    await borrarUsuarios(t.prisma, [a, b]);
    await t.app.close();
  });

  it('crea un objetivo con su avance en cero y valida los datos', async () => {
    await api(a).post('/objetivos', { nombre: 'Viaje', montoObjetivo: '0' }).expect(400);
    await api(a).post('/objetivos', { nombre: 'Viaje', montoObjetivo: 1000 }).expect(400);
    await api(a)
      .post('/objetivos', { nombre: 'Viaje', montoObjetivo: '1000', usuarioId: b.id })
      .expect(400);

    const res = await api(a)
      .post('/objetivos', {
        nombre: 'Viaje a Brasil',
        icono: '✈️',
        montoObjetivo: '1200000',
        moneda: 'ARS',
        fechaObjetivo,
      })
      .expect(201);
    const o = res.body as ObjetivoRes;
    viaje = o.id;
    expect(o).toMatchObject({
      nombre: 'Viaje a Brasil',
      estado: 'ACTIVO',
      montoObjetivo: '1200000.00',
      avance: { acumulado: '0.00', porcentaje: '0.00', faltante: '1200000.00', enCamino: false },
    });
  });

  it('los aportes (y retiros) suman al avance, igual que el cálculo de shared', async () => {
    await api(a).post(`/objetivos/${viaje}/aportes`, { monto: '0', fecha: hoyAr }).expect(400);
    await api(a)
      .post(`/objetivos/${viaje}/aportes`, { monto: '200000', fecha: haceUnAnio })
      .expect(201);
    await api(a)
      .post(`/objetivos/${viaje}/aportes`, { monto: '350000', fecha: hoyAr, nota: 'Aguinaldo' })
      .expect(201);
    await api(a).post(`/objetivos/${viaje}/aportes`, { monto: '-50000', fecha: hoyAr }).expect(201);

    const res = await api(a).get(`/objetivos/${viaje}`).expect(200);
    const o = res.body as ObjetivoRes & { avance: Record<string, unknown> };
    expect(o.avance).toEqual(
      calcularAvance({
        montoObjetivo: '1200000.00',
        acumulado: '500000.00',
        aportadoUltimosMeses: '300000.00', // el de hace un año no cuenta para el ritmo
        fechaObjetivo,
        aporteMensualPlaneado: null,
        hoy: hoyAr,
      }),
    );
    expect(o.aportes).toHaveLength(3);
    expect(o.aportes![0]!.fecha).toBe(hoyAr);

    const lista = await api(a).get('/objetivos').expect(200);
    expect((lista.body as ObjetivoRes[])[0]!.avance.acumulado).toBe('500000.00');
  });

  it('se puede dar por terminado antes del 100 % y volver a activar', async () => {
    const r = await api(a).patch(`/objetivos/${viaje}`, { estado: 'CUMPLIDO' }).expect(200);
    expect(r.body).toMatchObject({ estado: 'CUMPLIDO', avance: { acumulado: '500000.00' } });
    await api(a).patch(`/objetivos/${viaje}`, { estado: 'ACTIVO' }).expect(200);

    await api(a).post(`/objetivos/${viaje}/aportes`, { monto: '700000', fecha: hoyAr }).expect(201);
    const ok = await api(a).patch(`/objetivos/${viaje}`, { estado: 'CUMPLIDO' }).expect(200);
    expect(ok.body).toMatchObject({ estado: 'CUMPLIDO', avance: { porcentaje: '100.00' } });
  });

  it('borrar un aporte recalcula; la moneda no cambia con aportes', async () => {
    const detalle = (await api(a).get(`/objetivos/${viaje}`).expect(200)).body as ObjetivoRes;
    const ultimo = detalle.aportes![0]!;
    await api(a).delete(`/objetivos/${viaje}/aportes/${ultimo.id}`).expect(204);
    await api(a).delete(`/objetivos/${viaje}/aportes/${ultimo.id}`).expect(404);
    const despues = (await api(a).get(`/objetivos/${viaje}`).expect(200)).body as ObjetivoRes;
    expect(despues.avance.acumulado).toBe('500000.00');

    const r = await api(a).patch(`/objetivos/${viaje}`, { moneda: 'USD' }).expect(409);
    expect(codigo(r)).toBe('OBJETIVO_MONEDA_BLOQUEADA');
  });

  it('archivado no recibe aportes; borrar elimina todo', async () => {
    const res = await api(a)
      .post('/objetivos', { nombre: 'Auto', montoObjetivo: '5000', moneda: 'USD' })
      .expect(201);
    const id = (res.body as ObjetivoRes).id;
    await api(a).patch(`/objetivos/${id}`, { estado: 'ARCHIVADO' }).expect(200);
    const r = await api(a)
      .post(`/objetivos/${id}/aportes`, { monto: '10', fecha: hoyAr })
      .expect(422);
    expect(codigo(r)).toBe('OBJETIVO_ARCHIVADO');
    await api(a).delete(`/objetivos/${id}`).expect(204);
    await api(a).get(`/objetivos/${id}`).expect(404);
  });

  it('sin meta y con porcentaje de ingresos: solo acumula, sin fecha', async () => {
    const res = await api(a)
      .post('/objetivos', { nombre: 'Jubilación', porcentajeIngresos: '10' })
      .expect(201);
    const jubilacion = res.body as ObjetivoRes & { porcentajeIngresos: string | null };
    expect(jubilacion).toMatchObject({ montoObjetivo: null, porcentajeIngresos: '10.00' });
    expect(jubilacion.avance).toMatchObject({ porcentaje: null, faltante: null });

    await api(a)
      .post(`/objetivos/${jubilacion.id}/aportes`, { monto: '280000', fecha: hoyAr })
      .expect(201);
    const detalle = (await api(a).get(`/objetivos/${jubilacion.id}`).expect(200))
      .body as ObjetivoRes;
    expect(detalle.avance.acumulado).toBe('280000.00');

    // Fecha sin meta: al crear (400 del schema) y al editar (422).
    await api(a).post('/objetivos', { nombre: 'Salud', fechaObjetivo: fechaObjetivo }).expect(400);
    const r = await api(a)
      .patch(`/objetivos/${jubilacion.id}`, { fechaObjetivo: fechaObjetivo })
      .expect(422);
    expect(codigo(r)).toBe('OBJETIVO_FECHA_SIN_META');
    // Sin meta también se puede dar por terminado.
    await api(a).patch(`/objetivos/${jubilacion.id}`, { estado: 'CUMPLIDO' }).expect(200);
    await api(a).patch(`/objetivos/${jubilacion.id}`, { estado: 'ACTIVO' }).expect(200);

    // Se le puede poner meta y cambiar el porcentaje.
    const editado = (
      await api(a)
        .patch(`/objetivos/${jubilacion.id}`, {
          montoObjetivo: '1000000',
          porcentajeIngresos: '12.5',
        })
        .expect(200)
    ).body as ObjetivoRes & { porcentajeIngresos: string };
    expect(editado.porcentajeIngresos).toBe('12.50');
    expect(editado.avance.porcentaje).toBe('28.00');
  });

  it('"¿dónde lo tenés?": opcional, se guarda, se cambia y se borra', async () => {
    type ConUbicacion = ObjetivoRes & { ubicacion: string | null };
    const creado = (
      await api(a).post('/objetivos', { nombre: 'Auto', ubicacion: '  Mercado Pago ' }).expect(201)
    ).body as ConUbicacion;
    expect(creado.ubicacion).toBe('Mercado Pago');

    const sin = (await api(a).post('/objetivos', { nombre: 'Casa' }).expect(201))
      .body as ConUbicacion;
    expect(sin.ubicacion).toBeNull();

    const editado = (
      await api(a).patch(`/objetivos/${creado.id}`, { ubicacion: 'Bull Market (BMB)' }).expect(200)
    ).body as ConUbicacion;
    expect(editado.ubicacion).toBe('Bull Market (BMB)');
    const borrado = (await api(a).patch(`/objetivos/${creado.id}`, { ubicacion: null }).expect(200))
      .body as ConUbicacion;
    expect(borrado.ubicacion).toBeNull();

    await api(a)
      .post('/objetivos', { nombre: 'X', ubicacion: 'a'.repeat(61) })
      .expect(400);
    await api(a).delete(`/objetivos/${creado.id}`).expect(204);
    await api(a).delete(`/objetivos/${sin.id}`).expect(204);
  });

  it('ahorro previo: suma al avance pero no a lo puesto en el mes; se marca y se desmarca', async () => {
    const creado = (
      await api(a)
        .post('/objetivos', { nombre: 'Fondo', montoObjetivo: '1000000', ahorroInicial: '400000' })
        .expect(201)
    ).body as ObjetivoRes;
    expect(creado.avance.acumulado).toBe('400000.00');
    expect(creado.aportadoEsteMes).toBe('0.00');
    const detalle = (await api(a).get(`/objetivos/${creado.id}`).expect(200)).body as ObjetivoRes;
    expect(detalle.aportes).toEqual([
      expect.objectContaining({ monto: '400000.00', fecha: hoyAr, ahorroPrevio: true }),
    ]);

    const puesto = async () => {
      const r = await api(a)
        .get(`/resumen/mensual?periodo=${periodoDe(hoyAr)}`)
        .expect(200);
      const ars = (
        r.body as { monedas: { moneda: string; aportesObjetivos: string }[] }
      ).monedas.find((m) => m.moneda === 'ARS');
      return Number(ars?.aportesObjetivos ?? '0');
    };
    const antes = await puesto();
    const aporte = (
      await api(a)
        .post(`/objetivos/${creado.id}/aportes`, { monto: '1000', fecha: hoyAr })
        .expect(201)
    ).body as { id: string; ahorroPrevio: boolean };
    expect(aporte.ahorroPrevio).toBe(false);
    expect(await puesto()).toBe(antes + 1000);
    const enLista = async () =>
      ((await api(a).get('/objetivos').expect(200)).body as ObjetivoRes[]).find(
        (o) => o.id === creado.id,
      )?.aportadoEsteMes;
    expect(await enLista()).toBe('1000.00');

    const ruta = `/objetivos/${creado.id}/aportes/${aporte.id}`;
    await api(a).patch(ruta, {}).expect(400);
    await api(a).patch(ruta, { ahorroPrevio: 'si' }).expect(400);
    await api(a)
      .patch(`/objetivos/${creado.id}/aportes/no-existe`, { ahorroPrevio: true })
      .expect(404);
    const marcado = (await api(a).patch(ruta, { ahorroPrevio: true }).expect(200)).body as {
      ahorroPrevio: boolean;
    };
    expect(marcado.ahorroPrevio).toBe(true);
    expect(await puesto()).toBe(antes);
    expect(await enLista()).toBe('0.00');
    const conTodo = (await api(a).get(`/objetivos/${creado.id}`).expect(200)).body as ObjetivoRes;
    expect(conTodo.avance.acumulado).toBe('401000.00');

    await api(a).patch(ruta, { ahorroPrevio: false }).expect(200);
    expect(await puesto()).toBe(antes + 1000);

    // Otro usuario no lo puede marcar.
    await api(b).patch(ruta, { ahorroPrevio: true }).expect(404);
    const intacto = await t.prisma.aporteObjetivo.findUniqueOrThrow({ where: { id: aporte.id } });
    expect(intacto.ahorroPrevio).toBe(false);

    await api(a).delete(`/objetivos/${creado.id}`).expect(204);
  });

  it('aislamiento: otro usuario no ve ni toca objetivos ni aportes ajenos', async () => {
    const aporte = await t.prisma.aporteObjetivo.findFirstOrThrow({ where: { objetivoId: viaje } });
    expect((await api(b).get('/objetivos').expect(200)).body).toEqual([]);
    await api(b).get(`/objetivos/${viaje}`).expect(404);
    await api(b).patch(`/objetivos/${viaje}`, { nombre: 'Mío' }).expect(404);
    await api(b).delete(`/objetivos/${viaje}`).expect(404);
    await api(b).post(`/objetivos/${viaje}/aportes`, { monto: '1', fecha: hoyAr }).expect(404);
    await api(b).delete(`/objetivos/${viaje}/aportes/${aporte.id}`).expect(404);
    await api(b)
      .patch(`/objetivos/${viaje}/aportes/${aporte.id}`, { ahorroPrevio: true })
      .expect(404);

    const intacto = await t.prisma.objetivo.findUniqueOrThrow({ where: { id: viaje } });
    expect(intacto.nombre).toBe('Viaje a Brasil');
    expect(await t.prisma.aporteObjetivo.count({ where: { objetivoId: viaje } })).toBe(3);
  });
});
