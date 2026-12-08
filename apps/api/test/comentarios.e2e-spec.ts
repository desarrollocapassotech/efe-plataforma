import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

interface ComentarioAdminRes {
  id: string;
  texto: string;
  pantalla: string | null;
  leidoEn: string | null;
  usuario: { id: string; email: string };
}

describe('Comentarios (e2e)', () => {
  let t: AppDePrueba;
  let a: UsuarioDePrueba;
  let b: UsuarioDePrueba;
  let admin: UsuarioDePrueba;

  const listarAdmin = async (query = '') =>
    (
      await request(t.server)
        .get(`/api/v1/admin/comentarios${query}`)
        .set('Authorization', admin.auth)
        .expect(200)
    ).body as ComentarioAdminRes[];

  beforeAll(async () => {
    t = await crearAppDePrueba();
    a = await crearUsuario(t.server, 'comentarios-a');
    b = await crearUsuario(t.server, 'comentarios-b');
    admin = await crearUsuario(t.server, 'comentarios-admin');
    await t.prisma.usuario.update({ where: { id: admin.id }, data: { rol: 'ADMIN' } });
  });

  afterAll(async () => {
    await borrarUsuarios(t.prisma, [a, b, admin]);
    await t.app.close();
  });

  it('un usuario deja un comentario; sin sesión no se puede; vacío es inválido', async () => {
    await request(t.server).post('/api/v1/comentarios').send({ texto: 'Hola' }).expect(401);
    await request(t.server)
      .post('/api/v1/comentarios')
      .set('Authorization', a.auth)
      .send({ texto: '   ' })
      .expect(400);
    const r = await request(t.server)
      .post('/api/v1/comentarios')
      .set('Authorization', a.auth)
      .send({ texto: '  Me encanta la app  ', pantalla: '/tarjetas' })
      .expect(201);
    expect(r.body).toMatchObject({ id: expect.any(String) });
  });

  it('solo los admins los ven (con el usuario) y los marcan como leídos', async () => {
    await request(t.server)
      .get('/api/v1/admin/comentarios')
      .set('Authorization', b.auth)
      .expect(403);

    const delA = (await listarAdmin()).find((c) => c.usuario.id === a.id);
    expect(delA).toMatchObject({
      texto: 'Me encanta la app',
      pantalla: '/tarjetas',
      leidoEn: null,
    });
    expect(delA!.usuario.email).toBe(a.email);

    // Un usuario común no puede marcarlos.
    await request(t.server)
      .patch(`/api/v1/admin/comentarios/${delA!.id}`)
      .set('Authorization', b.auth)
      .send({ leido: true })
      .expect(403);

    await request(t.server)
      .patch(`/api/v1/admin/comentarios/${delA!.id}`)
      .set('Authorization', admin.auth)
      .send({ leido: true })
      .expect(204);
    expect((await listarAdmin('?soloNoLeidos=true')).some((c) => c.id === delA!.id)).toBe(false);

    await request(t.server)
      .patch('/api/v1/admin/comentarios/no-existe')
      .set('Authorization', admin.auth)
      .send({ leido: true })
      .expect(404);
  });
});
