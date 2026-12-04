# نُسُكَك — nuskak.com

صفحة الهبوط المبدئية لخدمة تأشيرات العمرة «نُسُكَك».

- `index.html` — الصفحة كاملة (HTML + CSS + JS في ملف واحد)
- `Dockerfile` — يقدّم الصفحة عبر nginx
- `docker-compose.yml` — للنشر على الـVPS خلف Traefik (يبني مباشرة من هذا المستودع)

## التحديث
1. عدّل `index.html` وادفع التغيير إلى `main`.
2. أعد نشر مشروع `nuskak` على الـVPS (Hostinger → Docker Manager) ليُعاد البناء من آخر نسخة.
