import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { DIAS_PARA_PURGAR } from '@efe/shared/schemas';
import { Prisma, type Usuario } from '@prisma/client';
import { categoriasDefaultPara } from '../../modules/categorias/plantilla';
import { CUENTA_PRINCIPAL } from '../../modules/cuentas/cuentas.service';
import { ConfigService } from '../../config/config.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AppException } from '../errors/app.exception';
import type { IdentidadToken } from './verificador-token';
import type { UsuarioActual } from './usuario-actual';

const UNA_HORA_MS = 60 * 60 * 1000;
/**
 * Cuánto se reusa el Usuario ya leído para el mismo uid. Cada request autenticado hacía un
 * viaje a la base solo para esto; al abrir la app salen 4-5 en paralelo. Lo que cambia por la
 * API (plan, baja, restauración) se invalida con `olvidar`; con más de una instancia, otra
 * podría ver un plan viejo hasta este tiempo.
 */
export const CACHE_SESION_MS = 15_000;
const MAX_CACHE = 5_000;

/** Convierte una identidad verificada de Firebase en el Usuario de la plataforma. */
@Injectable()
export class SesionService {
  private readonly cache = new Map<string, { usuario: Usuario; vence: number }>();
  private readonly ttlMs: number;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() config?: ConfigService,
  ) {
    // En test, sin caché: los e2e cambian rol y plan directo en la base.
    this.ttlMs = !config || config.esTest ? 0 : CACHE_SESION_MS;
  }

  /** Descarta la sesión guardada de un usuario (llamar al cambiarle plan, rol o estado). */
  olvidar(usuarioId: string): void {
    for (const [uid, { usuario }] of this.cache) {
      if (usuario.id === usuarioId) this.cache.delete(uid);
    }
  }

  private leerCache(firebaseUid: string, ahora: number): Usuario | undefined {
    const guardada = this.cache.get(firebaseUid);
    if (!guardada) return undefined;
    if (guardada.vence > ahora) return guardada.usuario;
    this.cache.delete(firebaseUid);
    return undefined;
  }

  private guardarCache(usuario: Usuario, ahora: number): void {
    if (this.ttlMs <= 0) return;
    if (this.cache.size >= MAX_CACHE) this.cache.clear();
    this.cache.set(usuario.firebaseUid, { usuario, vence: ahora + this.ttlMs });
  }

  async resolver(
    identidad: IdentidadToken,
    ahora = new Date(),
    { permiteEliminada = false } = {},
  ): Promise<UsuarioActual> {
    const enCache = this.leerCache(identidad.firebaseUid, ahora.getTime());
    const usuario = enCache ?? (await this.obtenerOCrear(identidad));

    if (usuario.eliminadoEn && !permiteEliminada) {
      // La web muestra cuándo se borra y ofrece recuperarla (POST /me/restaurar).
      throw new AppException(
        'CUENTA_ELIMINADA',
        'Tu cuenta está programada para eliminarse',
        HttpStatus.FORBIDDEN,
        {
          eliminadoEn: usuario.eliminadoEn.toISOString(),
          purgaEn: new Date(
            usuario.eliminadoEn.getTime() + DIAS_PARA_PURGAR * 24 * UNA_HORA_MS,
          ).toISOString(),
        },
      );
    }

    const datos: Prisma.UsuarioUpdateInput = {};
    if (
      !usuario.ultimoAccesoEn ||
      ahora.getTime() - usuario.ultimoAccesoEn.getTime() >= UNA_HORA_MS
    ) {
      datos.ultimoAccesoEn = ahora;
    }
    // Si cambió el email en Firebase, se sincroniza.
    if (identidad.email && identidad.email !== usuario.email) datos.email = identidad.email;
    const actualizado =
      Object.keys(datos).length > 0
        ? await this.prisma.usuario.update({ where: { id: usuario.id }, data: datos })
        : usuario;
    // Vence a los CACHE_SESION_MS de leerlo de la base, aunque se siga usando.
    if (!enCache || actualizado !== usuario) this.guardarCache(actualizado, ahora.getTime());

    return {
      id: actualizado.id,
      firebaseUid: actualizado.firebaseUid,
      email: actualizado.email,
      rol: actualizado.rol,
      plan: actualizado.plan,
    };
  }

  private async obtenerOCrear({ firebaseUid, email }: IdentidadToken): Promise<Usuario> {
    const existente = await this.prisma.usuario.findUnique({ where: { firebaseUid } });
    if (existente) return existente;

    if (!email) {
      throw new AppException(
        'TOKEN_SIN_EMAIL',
        'La cuenta de Firebase no tiene email',
        HttpStatus.UNAUTHORIZED,
      );
    }
    try {
      // Usuario nuevo: se crea con sus categorías default y su cuenta, todo o nada.
      return await this.prisma.$transaction(async (tx) => {
        const usuario = await tx.usuario.create({ data: { firebaseUid, email } });
        await tx.categoria.createMany({ data: categoriasDefaultPara(usuario.id) });
        // "Una sola cuenta": todo usuario arranca con su cuenta principal en pesos.
        await tx.cuenta.create({
          data: { ...CUENTA_PRINCIPAL.ARS, moneda: 'ARS', usuarioId: usuario.id, orden: 0 },
        });
        return usuario;
      });
    } catch (error) {
      // Dos requests simultáneos del mismo usuario nuevo: el segundo pierde la carrera.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.prisma.usuario.findUniqueOrThrow({ where: { firebaseUid } });
      }
      throw error;
    }
  }
}
