-- CreateEnum
CREATE TYPE "OrigenActualizacionPrecios" AS ENUM ('AUTOMATICA', 'MANUAL');

-- CreateEnum
CREATE TYPE "EstadoActualizacionPrecios" AS ENUM ('OK', 'SIN_DATOS', 'ERROR');

-- AlterTable
ALTER TABLE "precios_on" ADD COLUMN     "actualizadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Los precios ya cargados quedan con la hora en que se cargaron.
UPDATE "precios_on" SET "actualizadoEn" = "creadoEn";

-- CreateTable
CREATE TABLE "config_precios_on" (
    "id" TEXT NOT NULL DEFAULT 'unica',
    "automaticaActiva" BOOLEAN NOT NULL DEFAULT false,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,
    "actualizadoPor" TEXT,

    CONSTRAINT "config_precios_on_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "actualizaciones_precios_on" (
    "id" TEXT NOT NULL,
    "en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origen" "OrigenActualizacionPrecios" NOT NULL,
    "fuente" TEXT NOT NULL,
    "estado" "EstadoActualizacionPrecios" NOT NULL,
    "actualizadas" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "usuarioId" TEXT,

    CONSTRAINT "actualizaciones_precios_on_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "actualizaciones_precios_on_estado_en_idx" ON "actualizaciones_precios_on"("estado", "en" DESC);

-- CreateIndex
CREATE INDEX "actualizaciones_precios_on_origen_en_idx" ON "actualizaciones_precios_on"("origen", "en" DESC);

-- La última carga manual que ya existía pasa a ser la "última actualización".
INSERT INTO "actualizaciones_precios_on" ("id", "en", "origen", "fuente", "estado", "actualizadas")
SELECT 'act_inicial_' || to_char(max("creadoEn"), 'YYYYMMDDHH24MISS'), max("creadoEn"), 'MANUAL',
       'Carga manual EFE', 'OK', count(*)::int
FROM "precios_on"
WHERE "fecha" = (SELECT max("fecha") FROM "precios_on")
HAVING count(*) > 0;
