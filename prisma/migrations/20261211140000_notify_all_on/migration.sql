-- كل حالات الطلب تصل للعملاء (بريد + واتساب) إلا ما يوقفه العميل بنفسه من صفحة الإشعارات.
-- الإعدادات القديمة (مقفول / النتيجة فقط / جوازات محددة) كانت افتراضية وما اختارها العملاء: تُفتح مرة واحدة.
UPDATE "Account"
SET "notifyScope" = 'all', "notifyLevel" = 'every', "notifyChannels" = ARRAY['email', 'whatsapp']::TEXT[], "notifyMuted" = ARRAY[]::TEXT[]
WHERE "kind" IN ('AGENCY', 'PILGRIM');
