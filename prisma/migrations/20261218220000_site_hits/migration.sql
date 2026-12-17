-- زيارات الموقع: رقم عشوائي لكل جهاز، بدون IP ولا بيانات شخصية
CREATE TABLE "SiteHit" (
    "day" DATE NOT NULL,
    "visitor" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "n" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SiteHit_pkey" PRIMARY KEY ("day","visitor","page")
);
CREATE INDEX "SiteHit_page_day_idx" ON "SiteHit"("page", "day");
