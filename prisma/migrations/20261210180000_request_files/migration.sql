CREATE TABLE "RequestFile" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "note" TEXT,
    "fileId" TEXT,
    "requestedBy" TEXT,
    "uploadedBy" TEXT,
    "uploaderKind" TEXT,
    "uploadedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RequestFile_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RequestFile_requestId_idx" ON "RequestFile"("requestId");
ALTER TABLE "RequestFile" ADD CONSTRAINT "RequestFile_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "VisaRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
