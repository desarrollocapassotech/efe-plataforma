import { HttpStatus, Injectable } from '@nestjs/common';
import { tieneFeature } from '@efe/shared/features';
import type {
  AccesoInforme,
  GuardarInforme,
  Informe,
  InformeAdmin,
  InformeResumido,
  ListarInformesQuery,
} from '@efe/shared/schemas';
import { GuardarInformeSchema } from '@efe/shared/schemas';
import type { Informe as InformeDb, Plan, Prisma } from '@prisma/client';
import { AppException } from '../../common/errors/app.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { armarSlug, slugLibre } from './slug';

const noEncontrado = () =>
  new AppException('INFORME_NO_ENCONTRADO', 'Informe no encontrado', HttpStatus.NOT_FOUND);

/** Puede leer el informe completo con su plan. */
export function puedeLeer(plan: Plan, acceso: AccesoInforme): boolean {
  return tieneFeature(plan, acceso === 'PREMIUM' ? 'informes_exclusivos' : 'informes');
}

const aAdmin = (i: InformeDb): InformeAdmin => ({
  id: i.id,
  slug: i.slug,
  titulo: i.titulo,
  resumen: i.resumen,
  cuerpo: i.cuerpo,
  categoria: i.categoria,
  acceso: i.acceso,
  publicadoEn: i.publicadoEn?.toISOString() ?? null,
  creadoEn: i.creadoEn.toISOString(),
  actualizadoEn: i.actualizadoEn.toISOString(),
});

type Publicado = InformeDb & { publicadoEn: Date };

const aResumido = (i: Publicado, plan: Plan): InformeResumido => ({
  slug: i.slug,
  titulo: i.titulo,
  resumen: i.resumen,
  categoria: i.categoria,
  acceso: i.acceso,
  publicadoEn: i.publicadoEn.toISOString(),
  bloqueado: !puedeLeer(plan, i.acceso),
});

/** Cursor keyset por (publicadoEn desc, id desc). */
function codificarCursor(i: Publicado): string {
  return Buffer.from(JSON.stringify([i.publicadoEn.toISOString(), i.id])).toString('base64url');
}

function decodificarCursor(cursor: string): { publicadoEn: Date; id: string } {
  try {
    const [fecha, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as [string, string];
    const publicadoEn = new Date(fecha);
    if (Number.isNaN(publicadoEn.getTime()) || typeof id !== 'string' || !id) throw new Error();
    return { publicadoEn, id };
  } catch {
    throw new AppException(
      'CURSOR_INVALIDO',
      'El cursor de paginación no es válido',
      HttpStatus.BAD_REQUEST,
    );
  }
}

@Injectable()
export class InformesService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Admin -----------------------------------------------------------------------------

  /** Todos (borradores y publicados): primero los borradores, después por fecha. */
  async listarAdmin(): Promise<InformeAdmin[]> {
    const filas = await this.prisma.informe.findMany({
      orderBy: [{ publicadoEn: { sort: 'desc', nulls: 'first' } }, { actualizadoEn: 'desc' }],
      take: 500,
    });
    return filas.map(aAdmin);
  }

  async obtenerAdmin(id: string): Promise<InformeAdmin> {
    const i = await this.prisma.informe.findUnique({ where: { id } });
    if (!i) throw noEncontrado();
    return aAdmin(i);
  }

  /** Se crea como borrador. */
  async crear(entrada: GuardarInforme): Promise<InformeAdmin> {
    const datos = GuardarInformeSchema.parse(entrada);
    const base = armarSlug(datos.titulo);
    const usados = await this.prisma.informe.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    const slug = slugLibre(base, new Set(usados.map((u) => u.slug)));
    const i = await this.prisma.informe.create({ data: { ...datos, slug } });
    return aAdmin(i);
  }

  /** Edita el contenido. No cambia el slug ni el estado de publicación. */
  async editar(id: string, entrada: GuardarInforme): Promise<InformeAdmin> {
    const datos = GuardarInformeSchema.parse(entrada);
    try {
      return aAdmin(await this.prisma.informe.update({ where: { id }, data: datos }));
    } catch (e) {
      throw esNoEncontrado(e) ? noEncontrado() : e;
    }
  }

  /**
   * Publicar pone la fecha de hoy si era borrador (si ya estaba publicado, conserva la suya).
   * Despublicar lo vuelve a borrador.
   */
  async cambiarPublicacion(id: string, publicado: boolean): Promise<InformeAdmin> {
    const actual = await this.prisma.informe.findUnique({ where: { id } });
    if (!actual) throw noEncontrado();
    const publicadoEn = publicado ? (actual.publicadoEn ?? new Date()) : null;
    return aAdmin(await this.prisma.informe.update({ where: { id }, data: { publicadoEn } }));
  }

  async eliminar(id: string): Promise<void> {
    const r = await this.prisma.informe.deleteMany({ where: { id } });
    if (r.count === 0) throw noEncontrado();
  }

  // --- Usuarios --------------------------------------------------------------------------

  async listar(
    plan: Plan,
    q: ListarInformesQuery,
  ): Promise<{
    items: InformeResumido[];
    nextCursor: string | null;
  }> {
    const condiciones: Prisma.InformeWhereInput[] = [{ publicadoEn: { not: null } }];
    if (q.categoria) condiciones.push({ categoria: q.categoria });
    if (q.cursor) {
      const { publicadoEn, id } = decodificarCursor(q.cursor);
      condiciones.push({
        OR: [{ publicadoEn: { lt: publicadoEn } }, { publicadoEn, id: { lt: id } }],
      });
    }
    const filas = (await this.prisma.informe.findMany({
      where: { AND: condiciones },
      orderBy: [{ publicadoEn: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
    })) as Publicado[];
    const hayMas = filas.length > q.limit;
    const pagina = hayMas ? filas.slice(0, q.limit) : filas;
    const ultima = pagina.at(-1);
    return {
      items: pagina.map((i) => aResumido(i, plan)),
      nextCursor: hayMas && ultima ? codificarCursor(ultima) : null,
    };
  }

  /** Solo publicados. Si el plan no alcanza, viene sin cuerpo. */
  async obtener(plan: Plan, slug: string): Promise<Informe> {
    const i = await this.prisma.informe.findUnique({ where: { slug } });
    if (!i?.publicadoEn) throw noEncontrado();
    const resumido = aResumido(i as Publicado, plan);
    return { ...resumido, cuerpo: resumido.bloqueado ? null : i.cuerpo };
  }
}

function esNoEncontrado(e: unknown): boolean {
  return typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2025';
}
