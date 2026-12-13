# GEO eksperiment dizayni (PLAN.md 12, addendum 13-bo‘lim)

Maqsad: Markdown versiya va Knowledge Hub AI javoblarida Puls’ga havola (citation) va to‘g‘riligiga ta’sir qiladimi — shuni o‘lchash. Natija kafolat emas; kam namuna yoki chalg‘ituvchi omil bo‘lsa, xulosa “sababiy isbot” deb yozilmaydi.

## Guruhlar
- Benchmark savollari (`benchmark-prompts`) va ularning `targetUrls` sahifalari mavzu, davr va sifat (SEO/GEO ball) bo‘yicha juft-juft taqsimlanadi: biri **control**, biri **treatment** (`testGroup`).
- Ikkala guruhda SEO/GEO poydevori bir xil (canonical, JSON-LD, manbalar, sitemap).
- Treatment: maqolaning Markdown versiyasi ochiq. Control: Markdown so‘ralganda HTML beriladi. Bu sahifa darajasidagi o‘zgarish. Uni yoqish uchun alohida sozlama kerak bo‘ladi; hozircha Markdown hamma maqolada ochiq, shuning uchun 1-bosqich faqat baseline.
- Knowledge Hub va DNS o‘zgarishlari butun sayt darajasida: ular alohida davrda (oldin/keyin) kuzatiladi va Markdown testi bilan aralashtirilmaydi.

## Bosqichlar (deploydan keyin, 90 kun)
1. **1–15 kun, baseline.** Har til uchun kamida 30 ta tasdiqlangan savol (registr: 300 ga qadar). Har platformada haftasiga bir run, `source` (manual-ui yoki api) qayd etiladi; consumer UI natijasi API natijasiga teng deb olinmaydi.
2. **16–30 kun, Markdown pilot.** Treatment guruhida Markdown, control’da HTML. Crawler logi har hafta import qilinadi.
3. **31–60 kun, Knowledge Hub va datasetlar.** Hub DNS ulangandan keyin, oldin/keyin taqqoslash.
4. **61–90 kun, ko‘rib chiqish.** KPI’lar `/admin/geo-analytics` da: AI Citation Rate, Brand Mention Rate, Citation Share, Citation Accuracy, verified crawler so‘rovlari, Markdown Fetch Rate, AI referral, freshness (censored bilan).

## Qoidalar
- Maxraj 0 bo‘lsa natija N/A. Citation bo‘lmagan javoblar ham saqlanadi.
- Faqat User-Agent bo‘yicha aniqlangan botlar “verified” emas.
- Bir xil savol kamida 3 marta takrorlanadi (javoblar o‘zgaruvchan); farq guruhlar orasida ishonch oralig‘i bilan beriladi.
- Platforma API kalitlari va oylik byudjet egasining qarori bilan; kalitlar faqat server secrets’da.
