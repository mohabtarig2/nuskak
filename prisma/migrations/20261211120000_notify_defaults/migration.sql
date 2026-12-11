-- الإشعارات مفعّلة افتراضياً (بريد + واتساب، كل التحديثات)، والعميل يقدر يوقف أحداثاً بعينها
ALTER TABLE "Account" ALTER COLUMN "notifyScope" SET DEFAULT 'all';
ALTER TABLE "Account" ALTER COLUMN "notifyLevel" SET DEFAULT 'every';
ALTER TABLE "Account" ALTER COLUMN "notifyChannels" SET DEFAULT ARRAY['email', 'whatsapp']::TEXT[];
ALTER TABLE "Account" ADD COLUMN "notifyMuted" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- الحسابات اللي ما اختارت شي (الافتراضي القديم: مقفول بدون قنوات) ← تتفعّل
UPDATE "Account" SET "notifyScope" = 'all', "notifyLevel" = 'every', "notifyChannels" = ARRAY['email', 'whatsapp']::TEXT[]
WHERE "kind" IN ('AGENCY', 'PILGRIM') AND "notifyScope" = 'none' AND cardinality("notifyChannels") = 0;

-- وكالات أنشأتها الإدارة بالبريد فقط ← يُضاف واتساب
UPDATE "Account" SET "notifyChannels" = ARRAY['email', 'whatsapp']::TEXT[], "notifyLevel" = 'every'
WHERE "kind" = 'AGENCY' AND "notifyScope" = 'all' AND "notifyChannels" = ARRAY['email']::TEXT[];
