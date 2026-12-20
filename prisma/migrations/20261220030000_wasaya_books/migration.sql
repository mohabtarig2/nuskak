-- CreateTable
CREATE TABLE "WasayaBook" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WasayaBook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WasayaItem" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dua" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "fromLink" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WasayaItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WasayaBook_userId_key" ON "WasayaBook"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WasayaBook_code_key" ON "WasayaBook"("code");

-- CreateIndex
CREATE INDEX "WasayaItem_bookId_createdAt_idx" ON "WasayaItem"("bookId", "createdAt");

-- AddForeignKey
ALTER TABLE "WasayaBook" ADD CONSTRAINT "WasayaBook_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WasayaItem" ADD CONSTRAINT "WasayaItem_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "WasayaBook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

