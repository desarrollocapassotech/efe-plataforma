// Migración única de la app vieja `gastos` (Firestore `mis-gastos-mes`) a la plataforma.
// PLAN Fase 9. La lógica del mapeo (con tests) está en src/migracion-gastos/plan.ts.
//
// Uso (desde apps/api):
//   GASTOS_SERVICE_ACCOUNT=/ruta/clave-mis-gastos-mes.json \
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/migracion-gastos.ts \
//     --email capassoelias@gmail.com [--email-origen otro@mail] [--dia-cierre 25 --dia-vencimiento 5] [--ejecutar]
//
// - Sin --ejecutar (default): dry-run, solo imprime el reporte. No escribe nada.
// - --ejecutar: escribe todo en UNA transacción en la base de DATABASE_URL. Es de una sola vez:
//   deja una fila en `auditoria` (accion "migracion.gastos") y si ya existe, no hace nada.
// - El usuario destino tiene que existir (haber entrado a la web al menos una vez).
import prismaClient from '@prisma/client';
import { cert, deleteApp, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { resumenDelPeriodo } from '@efe/shared/tarjetas';
import { aString2Decimales, sumar } from '@efe/shared/dinero';
import { hoy } from '@efe/shared/fechas';
import {
  type CategoriaVieja,
  categoriaEquivalente,
  colorHex,
  type GastoViejo,
  type IngresoViejo,
  normalizarNombre,
  planificar,
  totalesMigrados,
  totalesViejos,
} from '../src/migracion-gastos/plan.ts';

const { PrismaClient } = prismaClient;
const ACCION = 'migracion.gastos';

function argumento(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const log = (...partes: unknown[]) => console.log(...partes); // eslint-disable-line no-console

async function leerFirestore(emailOrigen: string) {
  const ruta = process.env.GASTOS_SERVICE_ACCOUNT;
  if (!ruta)
    throw new Error(
      'Falta GASTOS_SERVICE_ACCOUNT (ruta al JSON de la service account de mis-gastos-mes).',
    );
  const credencial = JSON.parse(readFileSync(ruta, 'utf8')) as ServiceAccount & {
    project_id?: string;
  };
  if (credencial.project_id !== 'mis-gastos-mes') {
    throw new Error(
      `La service account es del proyecto "${credencial.project_id}", no de mis-gastos-mes.`,
    );
  }
  const app = initializeApp({ credential: cert(credencial) }, 'gastos');
  try {
    const uid = (await getAuth(app).getUserByEmail(emailOrigen)).uid;
    const db = getFirestore(app);
    const [categorias, proyectos, gastos, ingresos] = await Promise.all([
      db.collection(`users/${uid}/categories`).get(),
      db.collection(`users/${uid}/projects`).get(),
      db.collectionGroup('expenses').where('userId', '==', uid).get(),
      db.collectionGroup('incomes').where('userId', '==', uid).get(),
    ]);
    // El id real es el del documento (el campo `id` puede faltar en datos viejos).
    const conId = <T>(d: QueryDocumentSnapshot) => ({ ...d.data(), id: d.id }) as T;
    return {
      categorias: categorias.docs.map((d) => conId<CategoriaVieja>(d)),
      proyectos: proyectos.docs.map((d) => String(d.data().name ?? d.id)),
      gastos: gastos.docs.map((d) => conId<GastoViejo>(d)),
      ingresos: ingresos.docs.map((d) => conId<IngresoViejo>(d)),
    };
  } finally {
    await deleteApp(app);
  }
}

async function main(): Promise<void> {
  const email = argumento('email');
  if (!email) throw new Error('Falta --email (el usuario destino en la plataforma).');
  const emailOrigen = argumento('email-origen') ?? email;
  const ejecutar = process.argv.includes('--ejecutar');
  const config = {
    diaCierre: Number(argumento('dia-cierre') ?? 25),
    diaVencimiento: Number(argumento('dia-vencimiento') ?? 5),
  };

  log(`Leyendo la app vieja (${emailOrigen})…`);
  const viejo = await leerFirestore(emailOrigen);
  const plan = planificar(viejo.gastos, viejo.ingresos);

  // ── Reporte ──
  const cuotas = plan.compras.reduce((n, c) => n + c.cuotas.length, 0);
  log('\n=== App vieja ===');
  log(`Cuentas (proyectos): ${viejo.proyectos.join(', ') || '—'}  → todo va a una sola cuenta`);
  log(
    `Categorías: ${viejo.categorias.length} · Gastos: ${viejo.gastos.length} · Ingresos: ${viejo.ingresos.length}`,
  );
  log('\n=== Se crea ===');
  log(
    `Movimientos: ${plan.movimientos.filter((m) => m.tipo === 'GASTO').length} egresos, ${plan.movimientos.filter((m) => m.tipo === 'INGRESO').length} ingresos`,
  );
  log(
    `Compras en cuotas: ${plan.compras.length} (${cuotas} cuotas) en la tarjeta "Tarjeta migrada"`,
  );
  log(`Transferencias entre cuentas descartadas: ${plan.transferenciasDescartadas.length} pares`);
  if (plan.cuotasSueltas.length) {
    log('\nCuotas que no se pudieron agrupar (van como egresos sueltos):');
    for (const c of plan.cuotasSueltas) log(`  - ${c.descripcion}: ${c.motivo}`);
  }
  if (plan.transferenciasSinPar.length) {
    log('\nTransferencias sin su par (van como movimientos comunes):');
    for (const t of plan.transferenciasSinPar) log(`  - ${t}`);
  }
  if (plan.descartados.length) {
    log('\nNo se migran:');
    for (const d of plan.descartados) log(`  - ${d.id}: ${d.motivo}`);
  }

  const antes = totalesViejos(viejo.gastos, viejo.ingresos, plan);
  const despues = totalesMigrados(plan);
  const meses = [...new Set([...antes.keys(), ...despues.keys()])].sort();
  let diferencias = 0;
  log('\n=== Totales por mes (app vieja sin transferencias → migrado) ===');
  for (const mes of meses) {
    const a = antes.get(mes) ?? { gastos: '0.00', ingresos: '0.00' };
    const d = despues.get(mes) ?? { gastos: '0.00', ingresos: '0.00' };
    const ok = a.gastos === d.gastos && a.ingresos === d.ingresos;
    if (!ok) diferencias++;
    log(
      `${mes}  egresos ${a.gastos} → ${d.gastos}  ingresos ${a.ingresos} → ${d.ingresos}  ${ok ? 'OK' : 'DIFERENCIA'}`,
    );
  }
  log(diferencias ? `\n${diferencias} meses con diferencias.` : '\nTodos los meses coinciden.');

  if (!ejecutar) {
    log('\nDry-run: no se escribió nada. Para migrar, repetí con --ejecutar.');
    return;
  }
  if (diferencias) throw new Error('Hay meses con diferencias: no se migra.');

  // ── Escritura ──
  const prisma = new PrismaClient();
  try {
    const usuarios = await prisma.usuario.findMany({ where: { email, eliminadoEn: null } });
    if (usuarios.length !== 1) {
      throw new Error(
        `Se esperaba 1 usuario con email ${email} y hay ${usuarios.length}. ¿Entró a la web?`,
      );
    }
    const usuario = usuarios[0]!;
    if (await prisma.auditoria.findFirst({ where: { usuarioId: usuario.id, accion: ACCION } })) {
      log('\nEste usuario ya fue migrado: no se hace nada.');
      return;
    }

    const resultado = await prisma.$transaction(
      async (tx) => {
        // Cuenta principal en pesos (la misma que usa la API cuando no se manda cuentaId).
        const cuenta =
          (await tx.cuenta.findFirst({
            where: { usuarioId: usuario.id, moneda: 'ARS', archivada: false },
            orderBy: [{ orden: 'asc' }, { creadoEn: 'asc' }],
          })) ??
          (await tx.cuenta.create({
            data: { usuarioId: usuario.id, nombre: 'Mi plata', moneda: 'ARS' },
          }));

        // Categorías de egreso: las que ya tiene (por nombre o equivalencia) o nuevas.
        const existentes = await tx.categoria.findMany({
          where: { usuarioId: usuario.id, tipo: 'GASTO' },
        });
        const idPorNombre = new Map<string, string>();
        const nombresUsados = new Set(
          [
            ...plan.movimientos.map((m) => m.categoria),
            ...plan.compras.map((c) => c.categoria),
          ].filter((c): c is string => c !== null),
        );
        let creadas = 0;
        for (const nombre of nombresUsados) {
          const equivalente = categoriaEquivalente(
            nombre,
            existentes.map((e) => e.nombre),
          );
          const existente = existentes.find((e) => e.nombre === equivalente);
          if (existente) {
            idPorNombre.set(nombre, existente.id);
            continue;
          }
          const vieja = viejo.categorias.find(
            (c) => normalizarNombre(c.name) === normalizarNombre(nombre),
          );
          const nueva = await tx.categoria.create({
            data: {
              usuarioId: usuario.id,
              tipo: 'GASTO',
              nombre,
              icono: vieja?.icon ?? '📦',
              color: colorHex(vieja?.color),
              orden: existentes.length + creadas,
            },
          });
          creadas++;
          idPorNombre.set(nombre, nueva.id);
        }
        const categoriaId = (n: string | null) => (n ? (idPorNombre.get(n) ?? null) : null);

        await tx.movimiento.createMany({
          data: plan.movimientos.map((m) => ({
            usuarioId: usuario.id,
            cuentaId: cuenta.id,
            categoriaId: m.tipo === 'GASTO' ? categoriaId(m.categoria) : null,
            tipo: m.tipo,
            monto: m.monto,
            moneda: 'ARS' as const,
            fecha: new Date(`${m.fecha}T00:00:00Z`),
            descripcion: m.descripcion,
          })),
        });

        let pagos = 0;
        if (plan.compras.length) {
          const tarjeta = await tx.tarjeta.create({
            data: { usuarioId: usuario.id, nombre: 'Tarjeta migrada', ...config },
          });
          for (const c of plan.compras) {
            const compra = await tx.compraTarjeta.create({
              data: {
                usuarioId: usuario.id,
                tarjetaId: tarjeta.id,
                categoriaId: categoriaId(c.categoria),
                descripcion: c.descripcion,
                fecha: new Date(`${c.fecha}T00:00:00Z`),
                montoTotal: c.montoTotal,
                moneda: 'ARS',
                cantidadCuotas: c.cuotas.length,
              },
            });
            await tx.cuota.createMany({
              data: c.cuotas.map((q) => ({
                compraId: compra.id,
                usuarioId: usuario.id,
                tarjetaId: tarjeta.id,
                numero: q.numero,
                monto: q.monto,
                moneda: 'ARS' as const,
                periodoResumen: q.periodo,
              })),
            });
          }
          // Resúmenes que ya vencieron: se registran como pagados (en la app vieja ya estaban
          // pagos); los que vencen más adelante quedan "por venir".
          const porPeriodo = new Map<string, string>();
          for (const q of plan.compras.flatMap((c) => c.cuotas)) {
            porPeriodo.set(
              q.periodo,
              aString2Decimales(sumar(porPeriodo.get(q.periodo) ?? '0', q.monto)),
            );
          }
          const hoyAr = hoy();
          for (const [periodo, monto] of porPeriodo) {
            const vencimiento = resumenDelPeriodo(periodo, config).fechaVencimiento;
            if (vencimiento > hoyAr) continue;
            await tx.pagoResumen.create({
              data: {
                usuarioId: usuario.id,
                tarjetaId: tarjeta.id,
                cuentaId: cuenta.id,
                periodo,
                monto,
                moneda: 'ARS',
                fecha: new Date(`${vencimiento}T00:00:00Z`),
              },
            });
            pagos++;
          }
        }

        const datos = {
          origen: emailOrigen,
          movimientos: plan.movimientos.length,
          compras: plan.compras.length,
          cuotas,
          pagos,
          categoriasCreadas: creadas,
          transferenciasDescartadas: plan.transferenciasDescartadas.length,
        };
        await tx.auditoria.create({
          data: {
            usuarioId: usuario.id,
            accion: ACCION,
            entidad: 'usuario',
            entidadId: usuario.id,
            datos,
          },
        });
        return datos;
      },
      { timeout: 120_000, maxWait: 20_000 },
    );
    log('\nMigración hecha:', resultado);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
