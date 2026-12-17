# Nashr API’si — migratsiya va orqaga qaytarish

Migratsiya: `src/migrations/20261217_125444_editorial_api.ts` (bitta fayl, faqat **qo‘shuvchi**).

## 1. Nima o‘zgaradi

| Obyekt | O‘zgarish | Mavjud ma’lumotga ta’siri |
|---|---|---|
| `media` | yangi ustunlar: `source_url`, `image_kind` (event_photo / archive_photo), `provenance_checked_by`, `provenance_checked_at`, `provenance_usage_basis`, `uploaded_via` (standart `cms`) | yo‘q: hammasi bo‘sh yoki standart qiymat |
| `articles`, `_articles_v` | yangi ustun `event_date` / `version_event_date` | yo‘q (bo‘sh) |
| `articles_keywords`, `_articles_v_version_keywords` | yangi jadvallar (har tilda SEO kalit so‘zlari) | yo‘q |
| `users` | yangi ustun `service_account` (standart `false`) | yo‘q: mavjud hisoblar oddiy hisob bo‘lib qoladi |
| `editorial_api_keys` (+ `_scopes`) | yangi jadval: kalit ID, **faqat SHA-256 xesh**, muhit, ruxsatlar, muddat, bekor qilish | — |
| `editorial_api_log` | yangi jadval: audit jurnali | — |
| `editorial_api_idempotency` | yangi jadval: takroriy so‘rovlar (24 soat) | — |
| `payload_locked_documents_rels` | 3 ta yangi bog‘lanish ustuni (Payload’ning standart qismi) | yo‘q |

Mavjud maqolalar, URL’lar, sahifa dizayni va JSON-LD o‘zgarmaydi. JSON-LD’ga `keywords` faqat maqolada kalit so‘z
bo‘lsa qo‘shiladi (hozirgi maqolalarda yo‘q).

## 2. Deploy tartibi (asosiy sayt — faqat Abdullaning yozma ruxsati bilan)

1. Zaxira: `docker compose -f docker-compose.traefik.yml exec -T db pg_dump …` (DEPLOY.md 5-bo‘lim) — fayl nomini yozib qo‘ying.
2. Oldingi image tegini yozib qo‘ying (hozirgisi: `/healthz/` dagi `version`).
3. Yangi image’ni yuklang va `up -d app`. Migratsiya konteyner ishga tushganda avtomatik bajariladi
   (`Migrated: 20261217_125444_editorial_api` qatorini kuting), `/healthz/` yangi versiyani ko‘rsatsin.
4. Asosiy saytda `EDITORIAL_API_ENV` qo‘ymang (production’da standart `live`) yoki aniq `live` yozing.
5. Kalitlarni server ichida CLI bilan yarating (API_HANDOFF.md, 9-bo‘lim), fayldan Hamdamning GPT sozlamasiga ko‘chiring,
   so‘ng faylni o‘chiring.

Sinov serveri (staging) uchun xuddi shu, lekin alohida baza va `EDITORIAL_API_ENV=test`.

## 3. Orqaga qaytarish

Uch daraja, eng yengilidan boshlab:

**A. API’ni o‘chirish (kod va baza joyida qoladi).** `.env` ga `EDITORIAL_API_ENABLED=0`, keyin `up -d app`.
Barcha `/api/editorial/v1/…` so‘rovlari 404 qaytaradi. Yoki faqat kalitlarni bekor qilish:
`node editorial-api-keys.mjs revoke id=<kalitID>`.

**B. Oldingi image’ga qaytish (migratsiyani qaytarmasdan).** Migratsiya faqat qo‘shuvchi bo‘lgani uchun eski kod yangi
ustun/jadvallarga tegmaydi va ular bilan ishlay oladi. `GIT_SHA=<oldingi-sha> docker compose -f docker-compose.traefik.yml up -d app`.
Bu eng xavfsiz yo‘l: API orqali yaratilgan qoralama va suratlar bazada qoladi.

**C. Sxemani ham qaytarish.** Faqat B yetmasa. **Yangi image ishlab turganda**, zaxiradan keyin:

```sh
docker compose -f docker-compose.traefik.yml exec -T app node migrate.mjs down name=20261217_125444_editorial_api
```

Bu faqat ko‘rsatilgan **bitta** migratsiyaning `down()` qismini bitta tranzaksiyada bajaradi va `payload_migrations` dagi
yozuvini o‘chiradi (xato bo‘lsa hech narsa o‘zgarmaydi). Nom berilmasa yoki noto‘g‘ri bo‘lsa, hech narsa qilmaydi.
(Payload’ning `migrate:down` buyrug‘i standalone image’da ishlamaydi — u migratsiya fayllarini diskdan o‘qiydi; lokalda
`pnpm payload migrate:down` oxirgi **batch**ni qaytaradi.)

`down()` o‘chiradigan narsa: yuqoridagi jadvalda “yangi” deb ko‘rsatilganlarning hammasi. Natijada **yo‘qoladi**: API kalitlari,
audit jurnali, maqolalarning kalit so‘zlari va voqea sanasi, suratlarning manba/tekshiruv maydonlari. Maqolalar, suratlar
(fayl va asosiy maydonlar), foydalanuvchilar o‘chmaydi. Keyin darhol oldingi image’ni ishga tushiring (B) — yangi image
qaytarilgan sxema bilan ishlamaydi va keyingi ishga tushishda migratsiyani qayta qo‘llaydi.

**Eng oxirgi chora:** 1-qadamdagi zaxiradan tiklash (DEPLOY.md 5-bo‘lim) — deploydan keyingi hamma o‘zgarishlar yo‘qoladi.

## 4. Lokal tekshiruv natijasi (2026-12-17)

- `pnpm migrate` → `Migrated: 20261217_125444_editorial_api` (batch 2, yolg‘iz).
- `payload migrate:down` → faqat shu migratsiya qaytdi; yangi jadvallar va ustunlar yo‘q, `articles` (6) va `media` (6)
  qatorlari soni o‘zgarmadi.
- Production skripti (esbuild bilan yig‘ilgan `dist/migrate-prod.mjs`, image’da `migrate.mjs`): `down` nomsiz → hech narsa
  qilmadi; `down name=20261217_125444_editorial_api` → “Qaytarildi”, `editorial_api_keys` jadvali yo‘q, `payload_migrations` 28 → 27,
  `articles` 34 va `media` 16 qatori joyida; ikkinchi marta → “qo‘llanmagan”; oddiy ishga tushirish → migratsiya qayta qo‘llandi.
- Qayta `pnpm migrate` → yana qo‘llandi; `payload migrate:create --skip-empty` yangi fayl yaratmadi (sxema kod bilan bir xil).
- Topilgan va tuzatilgan muammo: Payload generatori `down()` da jadvallarni `CASCADE` bilan o‘chirib, keyin o‘sha FK’larni
  `DROP CONSTRAINT` qilardi — bu xato berardi (tranzaksiya qaytdi, hech narsa buzilmadi). Tartib qo‘lda to‘g‘rilandi va
  `IF EXISTS` qo‘shildi.
