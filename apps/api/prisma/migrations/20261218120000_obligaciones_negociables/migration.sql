-- CreateEnum
CREATE TYPE "ClasificacionEmisor" AS ENUM ('VERDE', 'AMARILLO', 'ROJO');

-- CreateEnum
CREATE TYPE "MonedaEmisionON" AS ENUM ('USD', 'DOLAR_LINKED', 'ARS');

-- CreateEnum
CREATE TYPE "LeyON" AS ENUM ('ARGENTINA', 'NUEVA_YORK', 'OTRA');

-- CreateEnum
CREATE TYPE "TipoTasaON" AS ENUM ('FIJA', 'VARIABLE', 'CERO_CUPON');

-- CreateEnum
CREATE TYPE "FrecuenciaPagoON" AS ENUM ('MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL', 'AL_VENCIMIENTO');

-- CreateTable
CREATE TABLE "emisores" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "sector" TEXT,
    "clasificacion" "ClasificacionEmisor",
    "criterio" TEXT,
    "clasificadoEn" DATE,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emisores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "obligaciones_negociables" (
    "id" TEXT NOT NULL,
    "ticker" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "emisorId" TEXT NOT NULL,
    "monedaEmision" "MonedaEmisionON" NOT NULL,
    "ley" "LeyON" NOT NULL,
    "fechaEmision" DATE NOT NULL,
    "fechaVencimiento" DATE NOT NULL,
    "tasaAnual" DECIMAL(9,4) NOT NULL,
    "tipoTasa" "TipoTasaON" NOT NULL,
    "descripcionTasa" TEXT,
    "frecuencia" "FrecuenciaPagoON" NOT NULL,
    "amortizacion" TEXT NOT NULL,
    "calificacion" TEXT,
    "calificadora" TEXT,
    "laminaMinima" DECIMAL(18,2),
    "notas" TEXT,
    "publicada" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "obligaciones_negociables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "flujos_on" (
    "id" TEXT NOT NULL,
    "onId" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "interes" DECIMAL(18,6) NOT NULL,
    "amortizacion" DECIMAL(18,6) NOT NULL,

    CONSTRAINT "flujos_on_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "precios_on" (
    "id" TEXT NOT NULL,
    "onId" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "precio" DECIMAL(18,6) NOT NULL,
    "moneda" "Moneda" NOT NULL,
    "fuente" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "precios_on_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "emisores_nombre_key" ON "emisores"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "obligaciones_negociables_ticker_key" ON "obligaciones_negociables"("ticker");

-- CreateIndex
CREATE INDEX "obligaciones_negociables_emisorId_idx" ON "obligaciones_negociables"("emisorId");

-- CreateIndex
CREATE INDEX "obligaciones_negociables_publicada_fechaVencimiento_idx" ON "obligaciones_negociables"("publicada", "fechaVencimiento");

-- CreateIndex
CREATE UNIQUE INDEX "flujos_on_onId_fecha_key" ON "flujos_on"("onId", "fecha");

-- CreateIndex
CREATE INDEX "precios_on_onId_fecha_idx" ON "precios_on"("onId", "fecha" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "precios_on_onId_fecha_fuente_key" ON "precios_on"("onId", "fecha", "fuente");

-- AddForeignKey
ALTER TABLE "obligaciones_negociables" ADD CONSTRAINT "obligaciones_negociables_emisorId_fkey" FOREIGN KEY ("emisorId") REFERENCES "emisores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flujos_on" ADD CONSTRAINT "flujos_on_onId_fkey" FOREIGN KEY ("onId") REFERENCES "obligaciones_negociables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "precios_on" ADD CONSTRAINT "precios_on_onId_fkey" FOREIGN KEY ("onId") REFERENCES "obligaciones_negociables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

