-- مقاعد الرحلة وزيادة أيام الزحمة
ALTER TABLE "FerrySailing" ADD COLUMN "seats" INTEGER;
ALTER TABLE "FerrySailing" ADD COLUMN "surcharge" DECIMAL(14,2) NOT NULL DEFAULT 0;
