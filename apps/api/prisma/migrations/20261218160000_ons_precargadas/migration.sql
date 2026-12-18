-- CreateEnum
CREATE TYPE "MonedaPagoON" AS ENUM ('MEP', 'CCL');

-- AlterTable
ALTER TABLE "obligaciones_negociables" ADD COLUMN     "enMonitor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "monedaPago" "MonedaPagoON",
ADD COLUMN     "origenDatos" TEXT,
ADD COLUMN     "revisar" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "fechaEmision" DROP NOT NULL;
