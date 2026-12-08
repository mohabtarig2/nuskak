-- أرقام الطلبات تبدأ من NSK-10001
SELECT setval(pg_get_serial_sequence('"VisaRequest"', 'number'), GREATEST(10000, (SELECT COALESCE(MAX("number"), 0) FROM "VisaRequest")));
