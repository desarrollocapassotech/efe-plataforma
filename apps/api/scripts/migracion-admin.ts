// Migración del admin de Firestore (proyecto efecapitaladmin) a Postgres. PLAN 11.2.
// La lógica del mapeo (con tests) está en src/migracion-admin/plan.ts.
//
// Uso (desde apps/api; base destino = DATABASE_URL del entorno o, si no está, la del .env):
//   pnpm migrar:admin                # dry-run: lee Firestore e imprime el reporte, no escribe
//   pnpm migrar:admin --detalle      # además lista cada cliente (nombre, brokers, monto)
//   pnpm migrar:admin --ejecutar     # escribe en la base de DATABASE_URL
//
// Credenciales de Firestore: las mismas FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL /
// FIREBASE_PRIVATE_KEY del .env de la API, o ADMIN_SERVICE_ACCOUNT=/ruta/clave.json.
//
// - Solo lee Firestore: no lo modifica.
// - Los ids de Postgres son los de Firestore (faktiaReferencia = id del cliente, "broker:<id>").
// - Idempotente: solo crea lo que falta; lo que ya existe en Postgres NO se pisa (así se puede
//   correr de nuevo después del corte sin perder cambios hechos desde el admin nuevo).
// - Todo en una transacción y deja una fila en `auditoria` (accion "migracion.admin").
import prismaClient from '@prisma/client';
import { cert, deleteApp, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { existsSync, readFileSync } from 'node:fs';
import { montoActual } from '@efe/shared/asesoramiento';
import { analizar, escribir, leerExistentes } from '../src/migracion-admin/escribir.ts';
import {
  type DocFirestore,
  type EntradaMigracion,
  planificar,
  resumir,
} from '../src/migracion-admin/plan.ts';

const { PrismaClient } = prismaClient;
const PROYECTO = 'efecapitaladmin';
const log = (...partes: unknown[]) => console.log(...partes); // eslint-disable-line no-console
const flag = (nombre: string) => process.argv.includes(`--${nombre}`);

// loadEnvFile no pisa lo que ya está en el entorno: con `DATABASE_URL=… pnpm migrar:admin` se
// usa esa base (la de producción) y las credenciales de Firestore salen igual del .env.
if (existsSync('.env')) process.loadEnvFile('.env');

function credencial(): ServiceAccount {
  const ruta = process.env.ADMIN_SERVICE_ACCOUNT;
  if (ruta) {
    const c = JSON.parse(readFileSync(ruta, 'utf8')) as Record<string, string>;
    return { projectId: c.project_id, clientEmail: c.client_email, privateKey: c.private_key };
  }
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    throw new Error(
      'Faltan FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY (o ADMIN_SERVICE_ACCOUNT).',
    );
  }
  return {
    projectId: FIREBASE_PROJECT_ID,
    clientEmail: FIREBASE_CLIENT_EMAIL,
    privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  };
}

/** Timestamp de Firestore → Date, en cualquier nivel (notas, fechas de baja, etc.). */
function sinTimestamps(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toDate();
  if (Array.isArray(v)) return v.map(sinTimestamps);
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sinTimestamps(x)]));
  }
  return v;
}

async function leerFirestore(): Promise<EntradaMigracion> {
  const c = credencial();
  if (c.projectId !== PROYECTO) {
    throw new Error(`Las credenciales son del proyecto "${c.projectId}", no de ${PROYECTO}.`);
  }
  const app = initializeApp({ credential: cert(c) }, 'migracion-admin');
  try {
    const db = getFirestore(app);
    const leer = async (nombre: string): Promise<DocFirestore[]> =>
      (await db.collection(nombre).get()).docs.map((d) => ({
        id: d.id,
        datos: sinTimestamps(d.data()) as Record<string, unknown>,
      }));
    const [clientes, brokers, planes, servicios] = await Promise.all(
      ['clients', 'brokers', 'planes', 'servicios'].map(leer),
    );
    return { clientes: clientes!, brokers: brokers!, planes: planes!, servicios: servicios! };
  } finally {
    await deleteApp(app);
  }
}

async function main(): Promise<void> {
  const ejecutar = flag('ejecutar');
  const prisma = new PrismaClient();
  try {
    const destino = new URL(process.env.DATABASE_URL ?? 'postgresql://sin-configurar');
    log(`Base destino: ${destino.host}${destino.pathname}`);

    const entrada = await leerFirestore();
    log(
      `Firestore ${PROYECTO}: ${entrada.clientes.length} clientes, ${entrada.brokers.length} brokers, ` +
        `${entrada.planes.length} planes, ${entrada.servicios.length} servicios.`,
    );

    const existentes = await leerExistentes(prisma);
    const plan = planificar(entrada, existentes.brokers);
    const analisis = analizar(plan, existentes);
    const { nuevos, yaEstaban } = analisis;
    const r = resumir(plan);

    log('\n── Qué se migra ──');
    log(
      `Clientes: ${r.clientes} (${r.habilitados} habilitados, ${r.deshabilitados} deshabilitados)`,
    );
    log(
      `  con datos fiscales: ${r.conFiscal} · con suscripción: ${r.conSuscripcion} (activas: ${r.suscripcionesActivas}) · notas: ${r.notas}`,
    );
    log(
      `  a facturar por ${r.periodo} (mes vencido): ${r.facturablesEnPeriodo} clientes, total $ ${r.totalPeriodo}`,
    );
    log(`Brokers: ${r.brokers} (con datos fiscales: ${r.brokersConFiscal})`);
    log(`Planes: ${plan.planes.map((p) => `${p.nombre} $ ${p.precio}`).join(' · ') || 'ninguno'}`);
    log(
      `Servicios: ${plan.servicios.map((p) => `${p.nombre} $ ${p.precio}`).join(' · ') || 'ninguno'}`,
    );

    log(
      `\nA crear: ${nuevos.clientes.length} clientes, ${nuevos.brokers.length} brokers, ` +
        `${nuevos.planes.length} planes, ${nuevos.servicios.length} servicios.`,
    );
    if (yaEstaban.clientes || yaEstaban.brokers || yaEstaban.planes || yaEstaban.servicios) {
      log(
        `Ya estaban en Postgres (no se tocan): ${yaEstaban.clientes} clientes, ${yaEstaban.brokers} brokers, ` +
          `${yaEstaban.planes} planes, ${yaEstaban.servicios} servicios.`,
      );
    }

    log(`\n── Avisos (${plan.avisos.length}) ──`);
    plan.avisos.forEach((a) => log(`- ${a}`));

    if (flag('detalle')) {
      log('\n── Clientes ──');
      const nombreBroker = new Map(
        [...existentes.brokers, ...plan.brokers].map((b) => [b.id, b.nombre]),
      );
      for (const c of plan.clientes) {
        const monto = c.suscripcion ? montoActual(c.suscripcion) : undefined;
        log(
          `${c.id}  ${c.nombre} ${c.apellido}${c.deshabilitadoEn ? ' [deshabilitado]' : ''}` +
            `  brokers: ${c.brokerIds.map((b) => nombreBroker.get(b)).join(', ') || '-'}` +
            `  ${monto ? `$ ${monto}/mes` : 'sin suscripción'}`,
        );
      }
    }

    if (!ejecutar) {
      log('\nDry-run: no se escribió nada. Para migrar: --ejecutar');
      return;
    }

    await escribir(prisma, analisis);
    log(
      `\nListo: ${nuevos.clientes.length} clientes, ${nuevos.brokers.length} brokers, ` +
        `${nuevos.planes.length} planes y ${nuevos.servicios.length} servicios creados.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
