-- تغيير الاسم: نُسُكَك ← زائرون (اسم مرسل البريد والقوالب والرسائل المحفوظة في الإعدادات)
UPDATE "Setting" SET "value" = replace("value"::text, 'نُسُكَك', 'زائرون')::jsonb WHERE "value"::text LIKE '%نُسُكَك%';
UPDATE "User" SET "name" = replace("name", 'نُسُكَك', 'زائرون') WHERE "role" = 'ADMIN' AND "name" LIKE '%نُسُكَك%';
