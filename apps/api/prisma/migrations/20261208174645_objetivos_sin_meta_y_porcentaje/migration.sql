-- AlterTable
ALTER TABLE "objetivos" ADD COLUMN     "porcentajeIngresos" DECIMAL(5,2),
ALTER COLUMN "montoObjetivo" DROP NOT NULL;
