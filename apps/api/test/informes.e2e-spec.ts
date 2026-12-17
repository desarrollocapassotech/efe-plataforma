import request from 'supertest';
import {
  type AppDePrueba,
  borrarUsuarios,
  crearAppDePrueba,
  crearUsuario,
  type UsuarioDePrueba,
} from './helpers';

interface InformeAdminRes {
  id: string;
  slug: string;
  titulo: string;
  publicadoEn: string | null;
  acceso: string;
}
interface InformeRes {
  slug: string;
  titulo: string;
  categoria: string;
  bloqueado: boolean;
  cuerpo?: string | null;
}

describe('Informes (e2e)', () => {
  let t: AppDePrueba;
  let free: UsuarioDePrueba;
  let premium: UsuarioDePrueba;
  let admin: UsuarioDePrueba;
  const creados: string[] = [];
  const marca = `e2e${Date.now()}`;

  const base = (titulo: string, extra: Record<string, unknown> = {}) => ({
    titulo: `${marca} ${titulo}`,
    resumen: 'Qué pasó y por qué importa.',
    cuerpo: '## Qué está pasando\n\nTexto con **negritas**.',
    categoria: 'DOLAR_E_INFLACION',
    ...extra,
  });

  const crear = async (titulo: string, extra: Record<string, unknown> = {}) => {
    const r = await request(t.server)
      .post('/api/v1/admin/informes')
      .set('Authorization', admin.auth)
      .send(base(titulo, extra))
      .expect(201);
    const i = r.body as InformeAdminRes;
    creados.push(i.id);
    return i;
  };

  const publicar = (id: string, publicado = true) =>
    request(t.server)
      .put(`/api/v1/admin/informes/${id}/publicacion`)
      .set('Authorization', admin.auth)
      .send({ publicado })
      .expect(200);

  const listar = async (u: UsuarioDePrueba, query = '') =>
    (
      (
        await request(t.server)
          .get(`/api/v1/informes${query}`)
          .set('Authorization', u.auth)
          .expect(200)
      ).body as { items: InformeRes[]; nextCursor: string | null }
    ).items.filter((i) => i.titulo.startsWith(marca));

  beforeAll(async () => {
    t = await crearAppDePrueba();
    free = await crearUsuario(t.server, 'informes-free');
    premium = await crearUsuario(t.server, 'informes-premium');
    admin = await crearUsuario(t.server, 'informes-admin');
    await t.prisma.usuario.update({ where: { id: admin.id }, data: { rol: 'ADMIN' } });
    await t.prisma.usuario.update({ where: { id: premium.id }, data: { plan: 'PREMIUM' } });
  });

  afterAll(async () => {
    await t.prisma.informe.deleteMany({ where: { id: { in: creados } } });
    await borrarUsuarios(t.prisma, [free, premium, admin]);
    await t.app.close();
  });

  it('solo los admins crean, editan y publican', async () => {
    await request(t.server)
      .post('/api/v1/admin/informes')
      .set('Authorization', free.auth)
      .send(base('x'))
      .expect(403);
    await request(t.server)
      .get('/api/v1/admin/informes')
      .set('Authorization', free.auth)
      .expect(403);
    await request(t.server)
      .post('/api/v1/admin/informes')
      .set('Authorization', admin.auth)
      .send({ ...base('x'), titulo: '  ' })
      .expect(400);
  });

  it('crea borrador con slug sin acentos y sin repetir', async () => {
    const a = await crear('¿Qué pasa con el dólar?');
    const b = await crear('¿Qué pasa con el dólar?');
    expect(a.publicadoEn).toBeNull();
    expect(a.acceso).toBe('TODOS');
    expect(a.slug).toBe(`${marca}-que-pasa-con-el-dolar`);
    expect(b.slug).toBe(`${a.slug}-2`);

    // Editar no cambia el slug.
    const r = await request(t.server)
      .put(`/api/v1/admin/informes/${a.id}`)
      .set('Authorization', admin.auth)
      .send(base('Otro título'))
      .expect(200);
    expect((r.body as InformeAdminRes).slug).toBe(a.slug);
    expect((r.body as InformeAdminRes).titulo).toBe(`${marca} Otro título`);

    await request(t.server)
      .put('/api/v1/admin/informes/no-existe')
      .set('Authorization', admin.auth)
      .send(base('x'))
      .expect(404);
  });

  it('los usuarios ven solo publicados; los Premium van sin cuerpo para FREE', async () => {
    const abierto = await crear('Abierto', { categoria: 'RENTA_FIJA' });
    const exclusivo = await crear('Exclusivo', { acceso: 'PREMIUM' });
    const borrador = await crear('Borrador');

    // Antes de publicar no aparece y su detalle da 404.
    expect((await listar(free)).some((i) => i.slug === abierto.slug)).toBe(false);
    await request(t.server)
      .get(`/api/v1/informes/${borrador.slug}`)
      .set('Authorization', free.auth)
      .expect(404);

    await publicar(abierto.id);
    await publicar(exclusivo.id);

    const deFree = await listar(free);
    expect(deFree.map((i) => i.slug)).toEqual([exclusivo.slug, abierto.slug]);
    expect(deFree.find((i) => i.slug === exclusivo.slug)!.bloqueado).toBe(true);
    expect(deFree.find((i) => i.slug === abierto.slug)!.bloqueado).toBe(false);
    expect(deFree[0]).not.toHaveProperty('cuerpo');

    const detalleFree = (
      await request(t.server)
        .get(`/api/v1/informes/${exclusivo.slug}`)
        .set('Authorization', free.auth)
        .expect(200)
    ).body as InformeRes;
    expect(detalleFree).toMatchObject({ bloqueado: true, cuerpo: null });

    const detallePremium = (
      await request(t.server)
        .get(`/api/v1/informes/${exclusivo.slug}`)
        .set('Authorization', premium.auth)
        .expect(200)
    ).body as InformeRes;
    expect(detallePremium.bloqueado).toBe(false);
    expect(detallePremium.cuerpo).toContain('**negritas**');

    // Filtro por categoría.
    const rentaFija = await listar(free, '?categoria=RENTA_FIJA');
    expect(rentaFija.map((i) => i.slug)).toEqual([abierto.slug]);
    await request(t.server)
      .get('/api/v1/informes?categoria=CUALQUIERA')
      .set('Authorization', free.auth)
      .expect(400);

    // Despublicar lo saca de la lista.
    await publicar(exclusivo.id, false);
    expect((await listar(premium)).some((i) => i.slug === exclusivo.slug)).toBe(false);
  });

  it('republicar conserva la fecha original', async () => {
    const i = await crear('Fecha');
    const p1 = (await publicar(i.id)).body as InformeAdminRes;
    const p2 = (await publicar(i.id)).body as InformeAdminRes;
    expect(p2.publicadoEn).toBe(p1.publicadoEn);
  });

  it('pagina por cursor sin repetir', async () => {
    const ids = [];
    for (const n of [1, 2, 3]) {
      const i = await crear(`Pagina ${n}`, { categoria: 'POLITICA_MONETARIA' });
      await publicar(i.id);
      ids.push(i.slug);
    }
    const vistos: string[] = [];
    let cursor: string | null = null;
    do {
      const q: string = `?categoria=POLITICA_MONETARIA&limit=2${cursor ? `&cursor=${cursor}` : ''}`;
      const r = (
        await request(t.server)
          .get(`/api/v1/informes${q}`)
          .set('Authorization', free.auth)
          .expect(200)
      ).body as { items: InformeRes[]; nextCursor: string | null };
      vistos.push(...r.items.filter((i) => i.titulo.startsWith(marca)).map((i) => i.slug));
      cursor = r.nextCursor;
    } while (cursor);
    expect(new Set(vistos).size).toBe(vistos.length);
    expect(vistos).toEqual(expect.arrayContaining(ids));
    await request(t.server)
      .get('/api/v1/informes?cursor=basura')
      .set('Authorization', free.auth)
      .expect(400);
  });

  it('eliminar', async () => {
    const i = await crear('Para borrar');
    await request(t.server)
      .delete(`/api/v1/admin/informes/${i.id}`)
      .set('Authorization', free.auth)
      .expect(403);
    await request(t.server)
      .delete(`/api/v1/admin/informes/${i.id}`)
      .set('Authorization', admin.auth)
      .expect(204);
    await request(t.server)
      .get(`/api/v1/admin/informes/${i.id}`)
      .set('Authorization', admin.auth)
      .expect(404);
  });
});
