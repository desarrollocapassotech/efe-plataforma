-- ONs que se ven por defecto en la curva de rendimientos de la web; se eligen desde el admin.
-- AlterTable
ALTER TABLE "obligaciones_negociables" ADD COLUMN     "enCurvaPrincipal" BOOLEAN NOT NULL DEFAULT false;

-- Arranca con las 30 principales que pasó Elías el 28/12/2026 (especie D; se cargan con el
-- ticker de la especie en pesos). Las que no estén cargadas no cambian nada.
UPDATE "obligaciones_negociables" SET "enCurvaPrincipal" = true WHERE "ticker" IN ('YM38O','LOC5O','PN34O','IRCNO','MGCNO','YMCYO','PN37O','TLCOO','LOC6O','YM42O','TLCUO','VSCPO','PN35O','IRCOO','VSCUO','TLCWO','YM39O','DNC7O','RUCDO','TLCMO','MGCMO','YMCXO','VSCRO','PN36O','TLCPO','VSCVO','YMCJO','YM34O','MGCOO','IRCPO');
