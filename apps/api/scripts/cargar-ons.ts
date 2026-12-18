// Carga inicial de las ON en dólares que sigue EFE (prisma/datos/ons-usd.json), para que Flor
// no tenga que darlas de alta una por una: solo las revisa, edita y les pega los precios.
//
// Uso (desde apps/api; base destino = DATABASE_URL del entorno o, si no está, la del .env):
//   pnpm cargar:ons                         # dry-run: valida e imprime qué haría, no escribe
//   pnpm cargar:ons --ejecutar              # escribe en la base de DATABASE_URL
//   pnpm cargar:ons --ejecutar --precios    # además carga el precio de prueba (solo desarrollo)
//
// - Idempotente: crea los emisores y las ONs que faltan (por nombre y por ticker). Lo que ya
//   existe NO se pisa, así no se pierde lo que se haya editado desde el admin.
// - Cada ON se valida con el mismo esquema que usa el admin al guardar.
// - Los precios de prueba son del Excel de Flor (PPI, fines de 2026): no van a producción.
// - Todo en una transacción y deja una fila en `auditoria` (accion "carga.ons").
import prismaClient from '@prisma/client';
import { existsSync, readFileSync } from 'node:fs';
import { hoy } from '@efe/shared/fechas';
import { GuardarONSchema } from '@efe/shared/schemas';

const { PrismaClient } = prismaClient;
const log = (...partes: unknown[]) => console.log(...partes); // eslint-disable-line no-console
const flag = (nombre: string) => process.argv.includes(`--${nombre}`);
if (existsSync('.env')) process.loadEnvFile('.env');

type ONArchivo = Record<string, unknown> & {
  ticker: string;
  emisor: string;
  precioPrueba: string | null;
};
type Archivo = { emisores: { nombre: string; sector: string | null }[]; ons: ONArchivo[] };

const archivo = JSON.parse(
  readFileSync(new URL('../prisma/datos/ons-usd.json', import.meta.url), 'utf8'),
) as Archivo;

// Validar todo antes de tocar la base.
const ons = archivo.ons.map((o) => {
  const { emisor, precioPrueba, ...resto } = o;
  const r = GuardarONSchema.safeParse({ ...resto, emisorId: 'pendiente' });
  if (!r.success) {
    throw new Error(`${o.ticker}: ${r.error.issues.map((i) => i.message).join('; ')}`);
  }
  return { datos: r.data, emisor, precioPrueba };
});
const nombres = new Set(archivo.emisores.map((e) => e.nombre));
for (const o of ons) {
  if (!nombres.has(o.emisor)) throw new Error(`${o.datos.ticker}: falta el emisor ${o.emisor}`);
}

const prisma = new PrismaClient();
const ejecutar = flag('ejecutar');
const conPrecios = flag('precios');
try {
  const [emisoresExistentes, onsExistentes] = await Promise.all([
    prisma.emisor.findMany({ select: { id: true, nombre: true } }),
    prisma.obligacionNegociable.findMany({ select: { ticker: true } }),
  ]);
  const idPorNombre = new Map(emisoresExistentes.map((e) => [e.nombre, e.id]));
  const tickers = new Set(onsExistentes.map((o) => o.ticker));
  const emisoresNuevos = archivo.emisores.filter((e) => !idPorNombre.has(e.nombre));
  const onsNuevas = ons.filter((o) => !tickers.has(o.datos.ticker));

  log(
    `Emisores: ${emisoresNuevos.length} nuevos, ${archivo.emisores.length - emisoresNuevos.length} ya estaban.`,
  );
  log(
    `ONs: ${onsNuevas.length} nuevas, ${ons.length - onsNuevas.length} ya estaban (no se tocan).`,
  );
  log(`  publicadas: ${onsNuevas.filter((o) => o.datos.publicada).length}`);
  log(`  en el monitor: ${onsNuevas.filter((o) => o.datos.enMonitor).length}`);
  log(`  para revisar: ${onsNuevas.filter((o) => o.datos.revisar).length}`);
  if (conPrecios) log(`  con precio de prueba: ${onsNuevas.filter((o) => o.precioPrueba).length}`);
  if (!ejecutar) {
    log('Dry-run: no se escribió nada. Corré con --ejecutar para cargar.');
  } else {
    const fecha = new Date(`${hoy()}T00:00:00Z`);
    await prisma.$transaction(
      async (tx) => {
        for (const e of emisoresNuevos) {
          const creado = await tx.emisor.create({ data: { nombre: e.nombre, sector: e.sector } });
          idPorNombre.set(e.nombre, creado.id);
        }
        for (const { datos, emisor, precioPrueba } of onsNuevas) {
          const { flujos, emisorId: _pendiente, fechaEmision, fechaVencimiento, ...ficha } = datos;
          await tx.obligacionNegociable.create({
            data: {
              ...ficha,
              emisorId: idPorNombre.get(emisor)!,
              fechaEmision: fechaEmision ? new Date(`${fechaEmision}T00:00:00Z`) : null,
              fechaVencimiento: new Date(`${fechaVencimiento}T00:00:00Z`),
              flujos: {
                create: flujos.map((f) => ({ ...f, fecha: new Date(`${f.fecha}T00:00:00Z`) })),
              },
              precios:
                conPrecios && precioPrueba
                  ? {
                      create: {
                        fecha,
                        precio: precioPrueba,
                        moneda: 'USD',
                        fuente: 'Prueba (Excel de Flor, PPI)',
                      },
                    }
                  : undefined,
            },
          });
        }
        await tx.auditoria.create({
          data: {
            accion: 'carga.ons',
            entidad: 'ObligacionNegociable',
            datos: {
              emisores: emisoresNuevos.length,
              ons: onsNuevas.length,
              preciosDePrueba: conPrecios,
            },
          },
        });
      },
      { timeout: 120_000 },
    );
    log('Listo.');
  }
} finally {
  await prisma.$disconnect();
}
