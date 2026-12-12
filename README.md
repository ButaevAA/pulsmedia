# puls.

**Banklar, to‘lovlar va fintex.** O‘zbekiston auditoriyasi uchun uch tilli (UZ / RU / EN) raqamli nashr: o‘quvchilar sayti va tahririyat CMS.

- Domen: pulsnotes.uz
- Telegram: [@pulsnotes](https://t.me/pulsnotes)

## Holat

1-bosqich (asos): Next.js + Payload + PostgreSQL loyihasi, V26 uslublari, rasmlar, vizual test asbobi. Sahifalar 2–4-bosqichlarda quriladi.

## Hujjatlar

| Fayl | Nima |
| --- | --- |
| [docs/PLAN.md](docs/PLAN.md) | Qurish rejasi: inventarizatsiya, sayt xaritasi, komponentlar, stack, kontent modeli, CMS, bosqichlar |
| [docs/Puls_Claude_Master_Prompt_V1.md](docs/Puls_Claude_Master_Prompt_V1.md) | Asosiy topshiriq |
| [docs/Puls_SEO_GEO_Founder_Addon_V1.md](docs/Puls_SEO_GEO_Founder_Addon_V1.md) | SEO/GEO va asoschi profili bo‘yicha qo‘shimcha topshiriq |
| [docs/Puls_Claude_GEO_AI_Knowledge_Layer_Addendum_V1.md](docs/Puls_Claude_GEO_AI_Knowledge_Layer_Addendum_V1.md) | GEO va AI Knowledge Layer: Knowledge Base, datasetlar, crawler access, GEO Analytics, Markdown, Public API, Knowledge Hub (reja: PLAN.md 12-bo‘lim) |
| [docs/design/Puls_V26.html](docs/design/Puls_V26.html) | Tasdiqlangan dizayn (brauzerda oching) |
| [docs/design/puls-logo.jpg](docs/design/puls-logo.jpg) | puls. logotipi |

## Asosiy qoida

O‘quvchilar sayti `Puls_V26.html` bilan **aynan bir xil** bo‘ladi: dizayn o‘zgartirilmaydi. Yagona tasdiqlangan qo‘shimcha: headerdagi umumiy til tanlovi (UZ / RU / EN), Qidiruvdan keyin, mavjud uslubda.

## Rejalashtirilgan stack

Next.js 16 (App Router, TypeScript) · Payload CMS 3 (`/admin`, shu ilova ichida) · PostgreSQL · S3-mos media saqlash (Cloudflare R2) · Playwright (V26 bilan vizual solishtirish).

Batafsil: [docs/PLAN.md](docs/PLAN.md).

## Ishga tushirish (lokal)

Talablar: Node.js 22.12+, pnpm 10, PostgreSQL 16 (yoki Docker).

```bash
cp .env.example .env            # PAYLOAD_SECRET ni o‘zgartiring
docker compose up -d db         # yoki o‘zingizning PostgreSQL
pnpm install
pnpm migrate                    # baza jadvallari
pnpm dev                        # http://localhost:3000/uz/ , CMS: http://localhost:3000/admin/
```

Birinchi marta `/admin/` ochilganda birinchi admin foydalanuvchi yaratiladi.

## Buyruqlar

| Buyruq | Nima qiladi |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Ishlab chiqish, build, production server |
| `pnpm migrate` / `pnpm migrate:create <nom>` | Migratsiyalarni qo‘llash / yangi migratsiya |
| `pnpm generate:types` / `pnpm generate:importmap` | Payload turlari va admin import map |
| `pnpm typecheck` / `pnpm test` | TypeScript va unit testlar |
| `pnpm assets:extract` / `pnpm assets:optimize` | V26 rasmlarini chiqarish va responsive variantlar |
| `pnpm v26:baselines` | V26 etalon skrinshotlari (19 sahifa × 5 kenglik) |
| `pnpm test:visual` | Sayt sahifalarini V26 etaloni bilan solishtirish |

## Tuzilma

```
src/
  app/(frontend)/[lang]/   o‘quvchilar sayti (/uz, /ru, /en)
  app/(payload)/           CMS (/admin) va API
  collections/             Payload kolleksiyalari
  migrations/              baza migratsiyalari
  styles/v26/              V26 uslublari, asl tartibda (dizayn manbai)
  styles/tokens.ts         asosiy tokenlar (ma’lumot uchun)
  lib/i18n.ts              tillar, vaqt zonasi
public/assets/v26/         V26 dan chiqarilgan 12 rasm + opt/ (AVIF/WebP)
tests/unit/                vitest
tests/visual/              V26 bilan vizual solishtirish (routes.ts xaritasi)
```

### Nega V26 CSS aynan ko‘chirildi

Dizayn “aynan bir xil” bo‘lishi kerak. V26 da 13 ta uslub bloki bir-birini ketma-ket ustidan yozadi; ularni qayta yozish farq keltirib chiqaradi. Shuning uchun bloklar asl tartibda saqlandi, React komponentlar esa V26 dagi HTML tuzilmasi va class nomlarini qaytaradi. Har sahifa `pnpm test:visual` bilan 5 kenglikda V26 ga solishtiriladi.

### Rasmlar

`public/assets/v26/` dagi maqola muqovalari, Telegram illustratsiyalari va telefon maketi AI illustratsiyalar; telefon ekranlaridagi yozuvlar haqiqiy Telegram postlari yoki statistika emas. Fimple logotipi hamkor logotipi.
