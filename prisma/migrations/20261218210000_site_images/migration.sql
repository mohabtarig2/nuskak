-- صور المقالات العامة، وغلاف المقال
CREATE TABLE "SiteImage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "small" BYTEA NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteImage_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Article" ADD COLUMN "cover" TEXT NOT NULL DEFAULT '', ADD COLUMN "coverAlt" TEXT NOT NULL DEFAULT '';
