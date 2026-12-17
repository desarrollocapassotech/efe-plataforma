-- CreateEnum
CREATE TYPE "CategoriaInforme" AS ENUM ('ECONOMIA_ARGENTINA', 'ECONOMIA_INTERNACIONAL', 'MERCADO_DE_CAPITALES', 'RENTA_FIJA', 'RENTA_VARIABLE', 'DOLAR_E_INFLACION', 'POLITICA_MONETARIA', 'EMPRESAS_Y_SECTORES');

-- CreateEnum
CREATE TYPE "AccesoInforme" AS ENUM ('TODOS', 'PREMIUM');

-- CreateTable
CREATE TABLE "informes" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "resumen" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "categoria" "CategoriaInforme" NOT NULL,
    "acceso" "AccesoInforme" NOT NULL DEFAULT 'TODOS',
    "publicadoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "informes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "informes_slug_key" ON "informes"("slug");

-- CreateIndex
CREATE INDEX "informes_publicadoEn_id_idx" ON "informes"("publicadoEn" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "informes_categoria_publicadoEn_idx" ON "informes"("categoria", "publicadoEn" DESC);
