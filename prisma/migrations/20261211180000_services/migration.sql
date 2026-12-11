-- خدمتان: عمرة من السودان (SD) وعمرة لمقيمي الإمارات (AE). كل الموجود يبقى SD.
CREATE TYPE "VisaService" AS ENUM ('SD', 'AE');

ALTER TABLE "Account" ADD COLUMN "services" "VisaService"[] DEFAULT ARRAY['SD']::"VisaService"[];
ALTER TABLE "Nationality" ADD COLUMN "enabledAe" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SalePrice" ADD COLUMN "service" "VisaService" NOT NULL DEFAULT 'SD';
ALTER TABLE "PurchasePrice" ADD COLUMN "service" "VisaService" NOT NULL DEFAULT 'SD';

ALTER TABLE "VisaRequest" ADD COLUMN "service" "VisaService" NOT NULL DEFAULT 'SD',
  ADD COLUMN "eidNo" TEXT, ADD COLUMN "eidExpiry" TIMESTAMP(3), ADD COLUMN "emirate" TEXT,
  ADD COLUMN "eidFrontFileId" TEXT, ADD COLUMN "eidBackFileId" TEXT,
  ADD COLUMN "ticketFileId" TEXT, ADD COLUMN "hotelFileId" TEXT, ADD COLUMN "insuranceFileId" TEXT;
CREATE INDEX "VisaRequest_service_status_idx" ON "VisaRequest"("service", "status");
