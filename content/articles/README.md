# Tahririy materiallar (import uchun)

Har material — alohida papka: `content/articles/<kalit>/` (kalit — tartib uchun, masalan `01-asosiy-stavka`).
`_` yoki `.` bilan boshlanadigan papkalar o‘tkazib yuboriladi.

```
content/articles/01-asosiy-stavka/
  meta.json   barcha tillar uchun umumiy ma’lumot
  uz.md       o‘zbekcha matn (majburiy)
  ru.md       ruscha matn
  en.md       inglizcha matn
  cover.png   muqova (ixtiyoriy, 1600×900; `node scripts/make-cover.mjs <papka>`)
```

## `uz.md` / `ru.md` / `en.md`

```markdown
---
title: Sarlavha (20–110 belgi)
slug: lotin-kichik-harflar-va-chiziqcha
lead: Asosiy savolga 60–300 belgida to‘g‘ridan-to‘g‘ri javob: kim, nima, qachon, raqam.
seoTitle: Qidiruv uchun sarlavha (70 belgigacha)
seoDescription: Meta description, 50–170 belgi, sarlavhadan va boshqa tildan farqli.
intent: O‘quvchi qaysi savolga javob oladi?
keyPoints:
  - Birinchi asosiy fikr.
  - Ikkinchi asosiy fikr.
---
Matn Markdown’da. H1 ishlatilmaydi — oraliq sarlavhalar `## …`.
Manba matn ichida tabiiy havola bilan: [Markaziy bank](https://cbu.uz/...) ma’lum qildi.
Ichki havola: [Iqtisodiyot](/uz/iqtisodiyot/).
```

Sarlavha, lead va asosiy fikrlardagi raqamlar uch tilda bir xil bo‘lishi kerak (Quality Gate tekshiradi).

Manba havolasi gap ichidagi mazmunli so‘zga qo‘yiladi: `[Regulyator](https://…) nosozlikni lokal muammo deb izohladi.`
Alohida “Asl e’lon”, “Официальный источник”, “Primary source” kabi havola yozilmaydi.
Maqola sahifasida tartib: sarlavha → lead → muqova rasmi → muallif → (yangilik bo‘lmasa) asosiy fikrlar → matn.

## `meta.json`

```json
{
  "section": "economy",
  "format": "explainer",
  "topics": ["stavka-va-inflyatsiya"],
  "authors": ["abdulla-butaev"],
  "editor": "puls-tahririyati",
  "organizations": [
    { "slug": "markaziy-bank", "type": "regulator", "website": "https://cbu.uz",
      "name": { "uz": "Markaziy bank", "ru": "Центральный банк", "en": "Central Bank of Uzbekistan" },
      "aliases": ["O‘zbekiston Respublikasi Markaziy banki", "ЦБ"] }
  ],
  "targetEntities": ["markaziy-bank"],
  "geoCoverage": "uzbekistan",
  "publishedAt": "2026-12-14T09:00:00+05:00",
  "coverArt": { "figure": "14%", "motif": "line", "series": [16.5, 15, 14] },
  "cover": { "file": "cover.png", "credit": "puls.", "rights": "own",
             "alt": { "uz": "…", "ru": "…", "en": "…" } },
  "sources": [
    { "name": "Markaziy bank", "url": "https://cbu.uz/...", "kind": "primary",
      "publishedAt": "2026-12-11", "checkedAt": "2026-12-13" }
  ],
  "facts": [
    { "claim": { "uz": "…", "ru": "…", "en": "…" }, "claimType": "fact",
      "value": 14, "unit": "%", "period": "2026-12", "sourceUrl": "https://cbu.uz/...",
      "locator": "press-reliz, 1-xatboshi", "announcedAt": "2026-12-11", "verified": true }
  ],
  "related": [{ "key": "02-boshqa-material", "reason": { "uz": "…", "ru": "…", "en": "…" } }]
}
```

- `section`: `banks`, `fintech`, `payments`, `economy`, `ai`.
- `format`: `news`, `analysis`, `explainer`, `opinion`, `numbers`, `review`, `case`, `interview`, `update`, `research`, `digest`.
- `topics` — mavzularning o‘zbekcha sluglari (`scripts/seed.ts`). `authors` — `abdulla-butaev`, `puls-tahririyati`.
- `organizations` — bazada yo‘q bo‘lsa yaratiladi (`name.uz` va `type` bilan); bor bo‘lsa o‘zgartirilmaydi.
- `coverArt.series` — faqat haqiqiy, manbali qiymatlar (grafik ma’nosi bo‘lmasa `"motif": "none"`).
- `facts` — har bir raqam: birlik, davr, manba URL, dalil joyi va sana; tekshirilgan bo‘lsa `verified`.

## Import

Material odatdagi tahririy oqimdan o‘tadi: nashrga tayyorlik, uch til qoidasi va SEO/GEO Quality Gate (har til ≥ 9).
Gate o‘tmasa, material draft qoladi va skript har til bo‘yicha sabab va tuzatish vazifalarini chiqaradi.
Qayta ishga tushirish xavfsiz: material o‘zbekcha slug bo‘yicha topiladi va yangilanadi.

```bash
# Lokal (draft rejimi — nashr qilmaydi, faqat tekshiradi)
pnpm -s import:articles content/articles
# Lokal nashr
pnpm -s import:articles content/articles publish as=muharrir@email
# Production: bundle → serverdagi konteyner (image’da import-articles.mjs bor)
pnpm -s import:articles content/articles bundle > /tmp/articles.json
ssh server 'cd /opt/pulsmedia && docker compose … exec -T app node import-articles.mjs - publish as=muharrir@email' < /tmp/articles.json
```

Eski image’da `import-articles.mjs` bo‘lmasa: `pnpm build:scripts`, keyin
`docker cp dist/import-articles-prod.mjs <app-konteyner>:/app/import-articles.mjs` (xuddi shu commit’dagi kod bilan).

Bosh sahifa va ro‘yxatlar ISR cache sababli 30 daqiqagacha eski ko‘rinishi mumkin; material sahifasi darhol ochiladi.

## Indekslash

```bash
docker compose … exec app node indexing.mjs status   # holat va nashrdagi URL’lar
docker compose … exec app node indexing.mjs on       # robots.txt ochiladi + IndexNow (INDEXNOW_KEY bo‘lsa)
```
