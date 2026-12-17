import { periodoAFacturar } from '@efe/shared/asesoramiento';
import { sumarPeriodos } from '@efe/shared/fechas';
import request from 'supertest';
import { analizar, escribir, leerExistentes } from '../src/migracion-admin/escribir';
import { type EntradaMigracion, planificar } from '../src/migracion-admin/plan';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

/**
 * Escribe una migración de mentira (con la forma de los docs de Firestore) y la lee por la API,
 * como la va a ver el admin. Tablas globales: todo lleva un sufijo único y se borra al final.
 */
describe('Migración del admin Firestore → Postgres (e2e)', () => {
  let t: AppDePrueba;
  let admin: UsuarioDePrueba;
  const s = `m${Date.now().toString(36)}`;
  const periodo = periodoAFacturar();
  const antes = sumarPeriodos(periodo, -3);

  const entrada = (): EntradaMigracion => ({
    brokers: [
      { id: `${s}-b1`, datos: { name: `Balanz ${s}`, email: 'b@x.com', fiscal: null } },
      { id: `${s}-b2`, datos: { name: `IOL ${s}`, phone: '343 400' } },
    ],
    planes: [{ id: `${s}-p1`, datos: { nombre: `Básico ${s}`, precio: 15000 } }],
    servicios: [{ id: `${s}-s1`, datos: { nombre: `Informe ${s}`, precio: 5000.5 } }],
    clientes: [
      {
        id: `${s}-c1`,
        datos: {
          firstName: 'Ana',
          lastName: 'Pérez',
          email: 'ana@x.com',
          phone: '',
          investorProfile: 'Moderado',
          brokers: [`Balanz ${s}`, `Cocos ${s}`],
          notes: [{ text: 'primera charla', date: new Date('2026-03-01T12:00:00Z') }],
          createdAt: new Date('2026-02-10T12:00:00Z'),
          lastContact: new Date('2026-11-20T12:00:00Z'),
          suscripcion: {
            planId: `${s}-p1`,
            desde: antes,
            historial: [{ monto: 15000, desde: antes }],
          },
        },
      },
      {
        id: `${s}-c2`,
        datos: {
          firstName: 'Beto',
          lastName: 'Gómez',
          broker: `IOL ${s}`, // string viejo
          deshabilitadoEn: new Date('2026-10-01T12:00:00Z'),
          motivoDeshabilitacion: 'se mudó',
        },
      },
    ],
  });

  beforeAll(async () => {
    t = await crearAppDePrueba();
    admin = await crearUsuario(t.server, `admin-${s}`);
    await t.prisma.usuario.update({ where: { id: admin.id }, data: { rol: 'ADMIN' } });
  });

  afterAll(async () => {
    const p = t.prisma;
    await p.clienteAsesoramiento.deleteMany({ where: { id: { startsWith: s } } });
    await p.broker.deleteMany({ where: { nombre: { endsWith: s } } });
    await p.planAsesoramiento.deleteMany({ where: { id: { startsWith: s } } });
    await p.servicioAsesoramiento.deleteMany({ where: { id: { startsWith: s } } });
    await borrarUsuarios(p, [admin]);
    await t.app.close();
  });

  const migrar = async () => {
    const existentes = await leerExistentes(t.prisma);
    const a = analizar(planificar(entrada(), existentes.brokers), existentes);
    await escribir(t.prisma, a);
    return a;
  };

  it('migra con los ids de Firestore y la API lo devuelve como lo usa el admin', async () => {
    const a = await migrar();
    expect(a.nuevos.clientes).toHaveLength(2);
    expect(a.nuevos.brokers.map((b) => b.nombre).sort()).toEqual(
      [`Balanz ${s}`, `Cocos ${s}`, `IOL ${s}`].sort(),
    );

    const api = (r: string) =>
      request(t.server).get(`/api/v1/admin/asesoramiento${r}`).set('Authorization', admin.auth);

    const ana = (await api(`/clientes/${s}-c1`).expect(200)).body as Record<string, unknown>;
    expect(ana).toMatchObject({
      id: `${s}-c1`,
      faktiaReferencia: `${s}-c1`,
      nombre: 'Ana',
      telefono: null,
      perfilInversor: 'MODERADO',
      notas: [{ texto: 'primera charla', fecha: '2026-03-01T12:00:00.000Z' }],
      creadoEn: '2026-02-10T12:00:00.000Z',
      suscripcion: { planId: `${s}-p1`, desde: antes, montoActual: '15000.00', activa: true },
    });
    expect((ana.brokers as { nombre: string }[]).map((b) => b.nombre).sort()).toEqual(
      [`Balanz ${s}`, `Cocos ${s}`].sort(),
    );

    const beto = (await api(`/clientes/${s}-c2`).expect(200)).body as Record<string, unknown>;
    expect(beto).toMatchObject({
      deshabilitadoEn: '2026-10-01T12:00:00.000Z',
      suscripcion: null,
      brokers: [{ id: `${s}-b2`, nombre: `IOL ${s}` }],
    });

    const brokers = (await api('/brokers').expect(200)).body as {
      id: string;
      faktiaReferencia: string;
    }[];
    expect(brokers.find((b) => b.id === `${s}-b1`)?.faktiaReferencia).toBe(`broker:${s}-b1`);

    const audit = await t.prisma.auditoria.findFirst({
      where: { accion: 'migracion.admin' },
      orderBy: { creadoEn: 'desc' },
    });
    expect(audit?.datos).toMatchObject({
      creados: { clientes: 2, brokers: 3, planes: 1, servicios: 1 },
    });
  });

  it('correrla de nuevo no duplica ni pisa lo editado después', async () => {
    await t.prisma.clienteAsesoramiento.update({
      where: { id: `${s}-c1` },
      data: { nombre: 'Ana María' },
    });
    const a = await migrar();
    expect(a.nuevos).toEqual({ clientes: [], brokers: [], planes: [], servicios: [] });
    expect(a.yaEstaban).toMatchObject({ clientes: 2, planes: 1, servicios: 1 });
    const ana = await t.prisma.clienteAsesoramiento.findUniqueOrThrow({ where: { id: `${s}-c1` } });
    expect(ana.nombre).toBe('Ana María');
  });
});
