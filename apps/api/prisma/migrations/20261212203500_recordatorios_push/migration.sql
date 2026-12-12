-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "recordatorioGastos" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "recordatorioIngresos" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "recordatorioObjetivos" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "ultimoAvisoObjetivos" TEXT;

-- CreateTable
CREATE TABLE "dispositivos_push" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dispositivos_push_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dispositivos_push_token_key" ON "dispositivos_push"("token");

-- CreateIndex
CREATE INDEX "dispositivos_push_usuarioId_idx" ON "dispositivos_push"("usuarioId");

-- AddForeignKey
ALTER TABLE "dispositivos_push" ADD CONSTRAINT "dispositivos_push_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

