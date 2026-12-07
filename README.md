# puls.

**Banklar, to‘lovlar va fintex.** O‘zbekiston auditoriyasi uchun uch tilli (UZ / RU / EN) raqamli nashr: o‘quvchilar sayti va tahririyat CMS.

- Domen: pulsnotes.uz
- Telegram: [@pulsnotes](https://t.me/pulsnotes)

## Holat

Rejalashtirish bosqichi. Kod hali yozilmagan.

## Hujjatlar

| Fayl | Nima |
| --- | --- |
| [docs/PLAN.md](docs/PLAN.md) | Qurish rejasi: inventarizatsiya, sayt xaritasi, komponentlar, stack, kontent modeli, CMS, bosqichlar |
| [docs/Puls_Claude_Master_Prompt_V1.md](docs/Puls_Claude_Master_Prompt_V1.md) | Asosiy topshiriq |
| [docs/Puls_SEO_GEO_Founder_Addon_V1.md](docs/Puls_SEO_GEO_Founder_Addon_V1.md) | SEO/GEO va asoschi profili bo‘yicha qo‘shimcha topshiriq |
| [docs/design/Puls_V26.html](docs/design/Puls_V26.html) | Tasdiqlangan dizayn (brauzerda oching) |
| [docs/design/puls-logo.jpg](docs/design/puls-logo.jpg) | puls. logotipi |

## Asosiy qoida

O‘quvchilar sayti `Puls_V26.html` bilan **aynan bir xil** bo‘ladi: dizayn o‘zgartirilmaydi. Yagona tasdiqlangan qo‘shimcha: headerdagi umumiy til tanlovi (UZ / RU / EN), Qidiruvdan keyin, mavjud uslubda.

## Rejalashtirilgan stack

Next.js 16 (App Router, TypeScript) · Payload CMS 3 (`/admin`, shu ilova ichida) · PostgreSQL · S3-mos media saqlash (Cloudflare R2) · Playwright (V26 bilan vizual solishtirish).

Batafsil: [docs/PLAN.md](docs/PLAN.md).
