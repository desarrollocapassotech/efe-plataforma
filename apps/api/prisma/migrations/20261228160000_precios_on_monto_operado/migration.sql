-- Monto operado en el día de cada precio (volumen para la etiqueta de liquidez).
-- AlterTable
ALTER TABLE "precios_on" ADD COLUMN     "montoOperado" DECIMAL(20,2);
