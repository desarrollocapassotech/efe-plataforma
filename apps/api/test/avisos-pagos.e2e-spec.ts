import { hoy, sumarDias } from '@efe/shared/fechas';
import request from 'supertest';
import { EnviadorMail, type EnviadorMailDePrueba } from '../src/common/mail/enviador-mail';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

const SECRETO = 'secreto-de-jobs-para-los-e2e-de-efe-plataforma';

describe('Aviso de pagos de ONs por mail (e2e)', () => {
  let t: AppDePrueba;
  let mail: EnviadorMailDePrueba;
  let admin: UsuarioDePrueba;
  let comun: UsuarioDePrueba;
  let emisorId: string;
  const marca = `AV${String(Date.now()).slice(-5)}`;
  const dia = hoy();

  const crearON = (ticker: string, publicada: boolean, fechas: [string, string, string][]) =>
    t.prisma.obligacionNegociable.create({
      data: {
        ticker,
        nombre: `${marca} ${ticker}`,
        emisorId,
        monedaEmision: 'USD',
        ley: 'ARGENTINA',
        fechaVencimiento: new Date(`${sumarDias(dia, 400)}T00:00:00Z`),
        tasaAnual: '8',
        tipoTasa: 'FIJA',
        frecuencia: 'SEMESTRAL',
        amortizacion: 'En cuotas',
        publicada,
        flujos: {
          create: fechas.map(([fecha, interes, amortizacion]) => ({
            fecha: new Date(`${fecha}T00:00:00Z`),
            interes,
            amortizacion,
          })),
        },
      },
    });

  const correrJob = () =>
    request(t.server).post('/api/v1/internal/jobs/avisos-ons').set('X-Jobs-Secret', SECRETO);

  beforeAll(async () => {
    process.env.JOBS_SECRET = SECRETO;
    t = await crearAppDePrueba();
    mail = t.app.get(EnviadorMail) as EnviadorMailDePrueba;
    admin = await crearUsuario(t.server, 'avisos-admin');
    comun = await crearUsuario(t.server, 'avisos-comun');
    await t.prisma.usuario.update({
      where: { id: admin.id },
      data: { rol: 'ADMIN', nombre: 'Flor Prueba' },
    });
    emisorId = (await t.prisma.emisor.create({ data: { nombre: `${marca} Emisor` } })).id;
    await crearON(`${marca}A`, true, [
      [sumarDias(dia, 2), '4', '0'],
      [sumarDias(dia, 30), '4', '100'],
    ]);
    await crearON(`${marca}B`, true, [[sumarDias(dia, 7), '1.5', '25']]);
    // Borrador y pago fuera de la semana: no se avisan.
    await crearON(`${marca}C`, false, [[sumarDias(dia, 1), '3', '0']]);
    await crearON(`${marca}D`, true, [[sumarDias(dia, 8), '3', '0']]);
  });

  afterAll(async () => {
    await t.prisma.obligacionNegociable.deleteMany({ where: { emisorId } });
    await t.prisma.emisor.delete({ where: { id: emisorId } });
    await borrarUsuarios(t.prisma, [admin, comun]);
    await t.app.close();
  });

  beforeEach(() => mail.limpiar());

  it('sin el secreto no corre', async () => {
    await request(t.server).post('/api/v1/internal/jobs/avisos-ons').expect(401);
    expect(mail.enviados).toHaveLength(0);
  });

  it('manda a cada admin los pagos de las ONs publicadas de los próximos 7 días', async () => {
    const r = await correrJob().expect(200);
    expect(r.body).toMatchObject({ job: 'avisos-ons' });
    expect((r.body as { enviados: number }).enviados).toBeGreaterThanOrEqual(1);

    expect(mail.enviados.some((m) => m.para === comun.email)).toBe(false);
    const delAdmin = mail.enviados.filter((m) => m.para === admin.email);
    expect(delAdmin).toHaveLength(1);
    const { asunto, texto, html } = delAdmin[0]!;
    expect(asunto).toMatch(/^ONs: \d+ pagos? entre el /);
    expect(texto).toContain('Hola, Flor:');
    expect(texto).toContain(`${marca}A (${marca} Emisor), renta 4`);
    expect(texto).toContain(`${marca}B (${marca} Emisor), renta 1,5 y amortización 25`);
    expect(texto).not.toContain(`${marca}C`);
    expect(texto).not.toContain(`${marca}D`);
    expect(html).toContain(`<strong>${marca}B</strong>`);
    // El pago de A en 30 días no entra.
    expect(texto.match(new RegExp(`${marca}A`, 'g'))).toHaveLength(1);
  });
});
