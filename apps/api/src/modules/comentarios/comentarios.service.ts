import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  ComentarioAdmin,
  ComentarioCreado,
  CrearComentario,
  ListarComentariosAdminQuery,
} from '@efe/shared/schemas';
import { AppException } from '../../common/errors/app.exception';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ComentariosService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(usuarioId: string, datos: CrearComentario): Promise<ComentarioCreado> {
    const c = await this.prisma.comentario.create({
      data: { usuarioId, texto: datos.texto.trim(), pantalla: datos.pantalla ?? null },
      select: { id: true, creadoEn: true },
    });
    return { id: c.id, creadoEn: c.creadoEn.toISOString() };
  }

  /** Admin: los últimos 500, del más nuevo al más viejo. */
  async listarAdmin(q: ListarComentariosAdminQuery): Promise<ComentarioAdmin[]> {
    const filas = await this.prisma.comentario.findMany({
      where: q.soloNoLeidos ? { leidoEn: null } : {},
      orderBy: { creadoEn: 'desc' },
      take: 500,
      include: { usuario: { select: { id: true, email: true, nombre: true } } },
    });
    return filas.map((c) => ({
      id: c.id,
      texto: c.texto,
      pantalla: c.pantalla,
      creadoEn: c.creadoEn.toISOString(),
      leidoEn: c.leidoEn?.toISOString() ?? null,
      usuario: c.usuario,
    }));
  }

  async marcar(id: string, leido: boolean): Promise<void> {
    const r = await this.prisma.comentario.updateMany({
      where: { id },
      data: { leidoEn: leido ? new Date() : null },
    });
    if (r.count === 0) {
      throw new AppException(
        'COMENTARIO_NO_ENCONTRADO',
        'Comentario no encontrado',
        HttpStatus.NOT_FOUND,
      );
    }
  }
}
