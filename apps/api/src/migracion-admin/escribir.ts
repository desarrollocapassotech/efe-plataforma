// Escritura de la migración del admin (PLAN 11.2). El runner es scripts/migracion-admin.ts.
// Idempotente: solo crea lo que falta. Lo que ya está en Postgres no se pisa, así se puede
// correr de nuevo (por ejemplo, después del corte) sin perder cambios hechos desde el admin nuevo.
//
// Solo importa tipos de ./plan y usa el import default de @prisma/client: así el runner lo
// puede cargar con node (ESM, sin build) y jest con ts-jest.
import prismaClient, { type Prisma, type PrismaClient } from '@prisma/client';
import type { PlanMigracion } from './plan';

const { DbNull } = prismaClient.Prisma;

export interface Existentes {
  clientes: Set<string>;
  brokers: { id: string; nombre: string }[];
  planes: Set<string>;
  servicios: Set<string>;
}

export interface Analisis {
  plan: PlanMigracion;
  /** Lo que realmente se va a crear (el plan menos lo que ya existe). */
  nuevos: Pick<PlanMigracion, 'brokers' | 'planes' | 'servicios' | 'clientes'>;
  yaEstaban: { clientes: number; brokers: number; planes: number; servicios: number };
}

type Db = Pick<
  PrismaClient,
  | 'clienteAsesoramiento'
  | 'broker'
  | 'planAsesoramiento'
  | 'servicioAsesoramiento'
  | 'auditoria'
  | '$transaction'
>;

/** Lo que ya hay en Postgres (los brokers se le pasan a planificar para reusarlos por nombre). */
export async function leerExistentes(db: Db): Promise<Existentes> {
  const ids = async (q: Promise<{ id: string }[]>) => new Set((await q).map((x) => x.id));
  const [clientes, brokers, planes, servicios] = await Promise.all([
    ids(db.clienteAsesoramiento.findMany({ select: { id: true } })),
    db.broker.findMany({ select: { id: true, nombre: true } }),
    ids(db.planAsesoramiento.findMany({ select: { id: true } })),
    ids(db.servicioAsesoramiento.findMany({ select: { id: true } })),
  ]);
  return { clientes, brokers, planes, servicios };
}

/** El plan (armado con planificar(entrada, existentes.brokers)) menos lo que ya existe. */
export function analizar(plan: PlanMigracion, existentes: Existentes): Analisis {
  const nuevos = {
    // planificar ya deja afuera los brokers que existen (los reusa por nombre).
    brokers: plan.brokers,
    planes: plan.planes.filter((p) => !existentes.planes.has(p.id)),
    servicios: plan.servicios.filter((s) => !existentes.servicios.has(s.id)),
    clientes: plan.clientes.filter((c) => !existentes.clientes.has(c.id)),
  };
  return {
    plan,
    nuevos,
    yaEstaban: {
      clientes: plan.clientes.length - nuevos.clientes.length,
      brokers: existentes.brokers.length,
      planes: plan.planes.length - nuevos.planes.length,
      servicios: plan.servicios.length - nuevos.servicios.length,
    },
  };
}

const json = (v: unknown) => (v === null ? DbNull : (v as Prisma.InputJsonValue));

/** Crea todo lo nuevo en una transacción y deja una fila en `auditoria`. */
export async function escribir(db: Db, { nuevos, yaEstaban, plan }: Analisis): Promise<void> {
  await db.$transaction(
    async (tx) => {
      if (nuevos.brokers.length) {
        await tx.broker.createMany({
          data: nuevos.brokers.map((b) => ({ ...b, fiscal: json(b.fiscal) })),
          skipDuplicates: true,
        });
      }
      if (nuevos.planes.length) {
        await tx.planAsesoramiento.createMany({ data: nuevos.planes, skipDuplicates: true });
      }
      if (nuevos.servicios.length) {
        await tx.servicioAsesoramiento.createMany({ data: nuevos.servicios, skipDuplicates: true });
      }
      for (const c of nuevos.clientes) {
        const { brokerIds, suscripcion, fiscal, notas, creadoEn, ...campos } = c;
        await tx.clienteAsesoramiento.create({
          data: {
            ...campos,
            fiscal: json(fiscal),
            notas: notas.length ? json(notas) : DbNull,
            ...(creadoEn ? { creadoEn } : {}),
            brokers: { create: brokerIds.map((brokerId) => ({ brokerId })) },
            ...(suscripcion
              ? {
                  suscripcion: {
                    create: {
                      planId: suscripcion.planId,
                      desde: suscripcion.desde,
                      hasta: suscripcion.hasta,
                      historial: { create: suscripcion.historial },
                    },
                  },
                }
              : {}),
          },
        });
      }
      await tx.auditoria.create({
        data: {
          accion: 'migracion.admin',
          entidad: 'Asesoramiento',
          datos: {
            creados: {
              clientes: nuevos.clientes.length,
              brokers: nuevos.brokers.length,
              planes: nuevos.planes.length,
              servicios: nuevos.servicios.length,
            },
            yaEstaban,
            avisos: plan.avisos.length,
          },
        },
      });
    },
    { timeout: 120_000, maxWait: 20_000 },
  );
}
