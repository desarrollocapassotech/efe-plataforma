-- Monto operado de la especie en pesos (para la etiqueta de liquidez en pesos).
-- AlterTable
ALTER TABLE "precios_on" ADD COLUMN     "montoOperadoPesos" DECIMAL(22,2);
