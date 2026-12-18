# Nashr API’si — sinov ssenariylari va haqiqiy natijalar

**Sana:** 2026-12-17. **Muhit:** lokal sinov muhiti (cloud konteyner): PostgreSQL 16, `pnpm build` + `pnpm start`
(`NODE_ENV=production`, `EDITORIAL_API_ENV=test`), `pnpm seed` + `pnpm seed:v26` (CI bilan bir xil ma’lumot).
Asosiy sayt (pulsnotes.uz) va uning bazasiga **tegilmadi**: hech narsa deploy qilinmadi, haqiqiy maqola e’lon qilinmadi.
Kalitlar faqat test muhiti uchun (`puls_test_…`), repozitoriydan tashqarida, bu hujjatda yo‘q.

Avtomatik test: [`tests/e2e/editorial-api.spec.ts`](../../tests/e2e/editorial-api.spec.ts) (CI’da `pnpm test:e2e` ichida ishlaydi).

## Yig‘ma

| To‘plam | Natija |
|---|---|
| Unit (`pnpm test`, shu jumladan `tests/unit/editorial-api.test.ts` — 19 ta) | **458 / 458** o‘tdi |
| E2E hammasi (`pnpm test:e2e`: navigatsiya, nashr oqimi, admin/REST, API/hub, **nashr API’si**) | **46 / 46** o‘tdi |
| Nashr API’si E2E (8 ta test, qabul mezonlari 1–5 + audit) | **8 / 8** o‘tdi |
| `pnpm typecheck` | xatosiz |
| Migratsiya: up → down → up, sxema farqi | toza ([MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md), 4-bo‘lim) |
| Vizual (V26 bilan piksel taqqoslash) | lokal ishga tushirilmadi; dizayn fayllari o‘zgarmagan, CI’da ishlaydi |
| `pnpm check:security` | 28 tekshiruv OK; `pnpm audit` dagi 3 ta high (happy-dom, dompurify) — oldindan bor, bu PR qo‘shmagan. API Markdown’da xom HTML’ni rad etadi, shuning uchun happy-dom’ga ishonchsiz HTML bermaydi |

## Qabul mezonlari

### 1. Haqiqiy surat bilan UZ/RU/EN qoralama — bitta material

- Surat: Puls’ning o‘z fotosi (`content/media/markaziy-bank/markaziy-bank-2.webp`, Markaziy bank binosi) multipart bilan
  yuklandi → `201`, `media_id`, URL, `format: webp`, 1254×1254, `source_url`, `credit`, `image_kind: event_photo`,
  uch tildagi `alt`, tekshiruv yozuvi (`provenance`). E2E’da sharp bilan yaratilgan 1200×800 JPEG ishlatiladi.
- `POST /articles/` (namuna: [`examples/escrow-article.json`](examples/escrow-article.json), eskrou hisobvarag‘i) → `201`,
  bitta `id`, `status: draft`, `translations.uz/ru/en.status: ready`, `cms_edit_url`, SEO 10, GEO 9.1–9.5.
- CMS’da bitta maqola, uch locale bog‘langan; ommaviy URL’lar 404 (qoralama ko‘rinmaydi).
- Qoralama sitemap, news-sitemap, RSS, `/api/v1/articles`, `/api/v1/search`, sayt qidiruvi, bosh sahifa va bo‘lim
  ro‘yxatida yo‘q.

### 2. Takroriy so‘rov va to‘liq bo‘lmagan material

- Xuddi shu `Idempotency-Key` + xuddi shu so‘rov → `201`, `Idempotent-Replayed: true`, **o‘sha** `id` (dublikat yo‘q).
- Xuddi shu kalit + boshqa mazmun → `409 idempotency_key_reused`.
- Yangi kalit + band slug’lar → `409 slug_conflict` (uz, ru, en alohida ko‘rsatiladi).
- RU tarjimasisiz qoralama → nashr `422 publish_requirements_not_met`, xatoda `locale: ru` va maydonlar ro‘yxati; sahifa 404.
- Surat `credit` i olib tashlandi → nashr `422`, `field: cover.credit`; sahifa 404.
- Juda qisqa matn → `422 publish_gate_failed`, har til uchun SEO/GEO bahosi va sababi.

### 3. Ruxsatlar

- Qoralama kaliti (`media:write, articles:read, articles:draft:write`) bilan nashr → `403 insufficient_scope`.
- Nashr kaliti (`articles:read, articles:publish`) bilan `PATCH` → `403 insufficient_scope`.
- Qoralama kaliti bilan nashr qilingan maqolani `PATCH` → `403 article_not_editable`.
- `DELETE`/`PUT` → `405`. Payload REST (`/api/articles/…`) orqali o‘chirish/tahrir API kaliti bilan → `403`.
- Qayta nashr → `409 already_published`. Boshqa servis hisobi yaratgan maqola → `404`.
- Servis hisobi to‘g‘ri parol bilan ham CMS’ga kira olmaydi → `403`.

### 4. To‘liq qoralamani nashr qilish

- `POST /articles/{id}/publish/` → `200`, `status: published`, `published_at` (CMS qo‘ygan vaqt), `pages_verified: true`:
  `/uz/banklar/eskrou-hisobvaragi-sinov/`, `/ru/banki/eskrou-schet-test/`, `/en/banks/escrow-account-test/`.
- Uchala sahifa cookie’siz `200`; to‘g‘ri `<html lang>`; har tilda o‘z `title`, `description`, `og:title`,
  `og:description`; o‘z `canonical`; `hreflang` uz/ru/en/x-default bir-biriga; `NewsArticle` JSON-LD (`inLanguage`,
  `keywords`, rasm); bitta surat fayli (`api-11e2e292933e5c27.webp`) uchala tilda, `alt` va izoh har tilda o‘ziniki.
- Nashr javobi sahifalar tayyor bo‘lgandan keyin qaytadi (API sahifani o‘zi yangilab tekshiradi); tayyor bo‘lmasa
  `202 publishing` + `status_url` qaytadi, “published” deyilmaydi.
- Xuddi shu `Idempotency-Key` bilan nashr qayta yuborilsa → `200`, `Idempotent-Replayed: true`.

### 5. Noto‘g‘ri fayl va kalit

- GIF, SVG → `422 invalid_file_type` (tur fayl mazmunidan aniqlanadi, nom/MIME’dan emas); 16 MB → `413`;
  300×200 → `422 image_too_small`; metadata yo‘q → `422` va maydonlar ro‘yxati; Markdown’da `<script>`, `javascript:` →
  `422`.
- Muddati o‘tgan kalit → `401 api_key_expired`; bekor qilingan → `401 api_key_revoked`; live kalit test serverida →
  `401 invalid_api_key`; o‘zgartirilgan kalit → `401`; kalitsiz → `401`; `http` → `403 https_required`.
- Xato javoblarida kalit, xesh, stack, SQL yoki ichki yo‘l yo‘q (E2E kalit, fayl va ruxsat xatolarida tekshiradi).
- CLI `rotate` (`grace_hours=0`): eski kalit darhol `401`, yangisi ishlaydi.

### Audit jurnali

- `editorial-api-log`: har so‘rov uchun servis hisobi, kalit ID, amal (`media.upload`, `article.create`,
  `article.publish`, …), vaqt, material ID, natija (status + kod), `request_id`. Bekor qilingan/muddati o‘tgan kalit
  urinishlari ham servis hisobi bilan yoziladi.
- Jurnalni API yoki admin orqali yozib/o‘zgartirib/o‘chirib bo‘lmaydi (`403`); faqat muharrir va admin o‘qiydi.

## Topilgan va tuzatilgan muammolar

1. Route handler ichida `revalidatePath` javob tugagandan keyin ishlaydi → oldin 404 bo‘lib keshlangan sahifa darhol
   yangilanmasdi. Nashrdan keyin API sahifalarni Next’ning on-demand ISR orqali o‘zi yangilaydi va tekshiradi.
2. Migratsiyaning avtomatik `down()` qismi FK tartibi sababli xato berardi — tuzatildi.
3. Idempotentlik dastlab 4xx javoblarni ham saqlardi → endi faqat muvaffaqiyatli javoblar saqlanadi (xatoni tuzatib
   qayta yuborish mumkin).

## Hali tekshirilmagan (sinov serveri kerak)

- Haqiqiy HTTPS (Traefik → edge → app) orqali so‘rovlar va GPT Actions’dan fayl yuklash (`openaiFileIdRefs`):
  kod va unit test bor, lekin `files.oaiusercontent.com` dan haqiqiy yuklab olish faqat internetga chiqadigan sinov
  serverida tekshiriladi.
- Hamdam (ChatGPT agenti) bilan uchdan-uchga sinov: sinov serveri va test kalitlari berilgandan keyin.
