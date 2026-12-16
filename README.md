# زائرون — zairoon.com

منصة تأشيرات العمرة: لوحة الإدارة، بوابة المورّد، بوابة الوكلاء (B2B) بصلاحيات الموظفين، وواجهة المعتمر (B2C).

**التقنية:** Next.js 15 (App Router + Server Actions) · React 19 · TypeScript · Prisma 6 · PostgreSQL 16

## البنية

| المسار | لمن |
|---|---|
| `/` | الصفحة التعريفية: محتواها من الإدارة ← الإعدادات ← الصفحة التعريفية (`lib/landing.ts`) |
| `/login` `/register` `/join` | الدخول، تسجيل المعتمر، طلب انضمام وكيل |
| `/portal/*` | الوكيل وموظفوه والمعتمر: الطلبات، المحفظة، الشحن (ومنه الجنيه)، الموظفون |
| `/supplier/*` | المورّد: الطلبات الواردة، نظام العمرة، رفع التأشيرة، كشف الحساب |
| `/admin/*` | الإدارة: المراجعة، الطلبات، الشحن، الحسابات، القروبات، الأسعار، سعر الجنيه، الأرباح، الإعدادات |

قواعد العمل كلها في `lib/` — أهمها `lib/requests.ts` (حالات الطلب والاسترجاع)، `lib/pricing.ts` (أولوية الأسعار)، `lib/wallet.ts` (المحفظة كدفتر حركات)، `lib/rates.ts` (تثبيت سعر الجنيه بتوقيع خادم).

## التشغيل محلياً

```bash
docker run -d --name nuskak-db -e POSTGRES_USER=nuskak -e POSTGRES_PASSWORD=nuskak -e POSTGRES_DB=nuskak -p 5434:5432 postgres:16-alpine
cp .env.example .env          # عدّل ADMIN_PASSWORD (10 أحرف+) و SESSION_SECRET
npm install
npx prisma migrate deploy
SEED_DEMO=1 npm run db:seed   # المشرف + الجنسيات (+ مورّد وأسعار تجريبية)
npm run dev
```

## النشر (VPS خلف Traefik)

`docker-compose.yml` يبني من هذا المستودع ويشغّل: `db` ← `migrate` (ترحيل + seed) ← `app`.

متغيرات البيئة المطلوبة: `POSTGRES_PASSWORD`، `SESSION_SECRET`، `ADMIN_PASSWORD`.
اختيارية: `ADMIN_EMAIL`، `GOOGLE_CLIENT_ID`، `GOOGLE_CLIENT_SECRET`، `APP_DOMAIN` (افتراضي zairoon.com)، `BUILD_CONTEXT` (افتراضي GitHub، أو `.` للبناء المحلي).
