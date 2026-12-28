-- Qué datos de cada ON falta confirmar contra el prospecto; en el admin se tilda un ok por campo.
-- AlterTable
ALTER TABLE "obligaciones_negociables" ADD COLUMN     "camposRevisar" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Se deducen del motivo de revisión que ya tienen las ONs marcadas "para revisar".
UPDATE "obligaciones_negociables" o SET "camposRevisar" = ARRAY(
  SELECT DISTINCT c FROM unnest(ARRAY[
    CASE WHEN o."motivoRevision" ILIKE '%No encontramos el cronograma%' THEN 'FRECUENCIA' END,
    CASE WHEN o."motivoRevision" ILIKE '%No encontramos el cronograma%'
           OR o."motivoRevision" ILIKE '%cuotas%'
           OR o."motivoRevision" ILIKE '%amortiza antes%'
           OR o."motivoRevision" ILIKE '%parte del capital%' THEN 'AMORTIZACION' END,
    CASE WHEN o."motivoRevision" ILIKE '%No encontramos el cronograma%'
           OR o."motivoRevision" ILIKE '%TIR nos dio%'
           OR o."motivoRevision" ILIKE '%no está en el cronograma%' THEN 'CRONOGRAMA' END,
    CASE WHEN o."motivoRevision" ILIKE '%vence el%' THEN 'VENCIMIENTO' END
  ]) AS c WHERE c IS NOT NULL ORDER BY c
)
WHERE o."revisar" = true AND o."motivoRevision" IS NOT NULL;
