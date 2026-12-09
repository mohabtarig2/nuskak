-- CreateTable
CREATE TABLE "VisaEdit" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "source" TEXT NOT NULL,
    "note" TEXT,
    "actorName" TEXT NOT NULL,
    "actorKind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisaEdit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisaEdit_requestId_createdAt_idx" ON "VisaEdit"("requestId", "createdAt");

-- AddForeignKey
ALTER TABLE "VisaEdit" ADD CONSTRAINT "VisaEdit_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "VisaRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
