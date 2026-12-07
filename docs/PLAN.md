# puls. — sayt va CMS qurish rejasi

2026-12-07 · Asos: `docs/design/Puls_V26.html` (tasdiqlangan dizayn) va `docs/Puls_Claude_Master_Prompt_V1.md`

Jonli versiya (izoh qoldirish mumkin): https://claude.ai/artifact/Nck7bPLoyKU3NB7KBmqAZa

## 0. Asosiy qoida

O‘quvchilar sayti V26 bilan piksel darajasida bir xil bo‘ladi: ranglar, shriftlar, intervallar, ustunlar, breakpointlar, ikonkalar, banner o‘lchamlari. V26 dagi CSS qiymatlari to‘g‘ridan-to‘g‘ri dizayn tokenlariga ko‘chiriladi (qayta chizilmaydi). Har sahifa 360 / 390 / 768 / 1280 / 1440 px da V26 skrinshotlari bilan avtomatik solishtiriladi (visual regression). O‘zgaradigan yagona narsa ichki texnika: hash-router o‘rniga haqiqiy URL, soxta ma’lumot o‘rniga CMS.

## 1. V26 inventarizatsiyasi (brauzerda tekshirildi)

Prototip brauzerda ishga tushirildi va 110 ta ichki yo‘l avtomatik aylanib chiqildi; JS xatolari yo‘q.

| V26 yo‘li | Sahifa | Asosiy amallar |
| --- | --- | --- |
| `#/` | Bosh sahifa: Kun markazida, So‘nggi yangiliklar, Muharrir tanlovi, Mavzu dossyelari, Tahlil, Amaliy izohlar, Mavzuni kuzating, timeline, Puls Data teaser, email kuzatish, Telegram CTA | saqlash, ulashish, kuzatish, email |
| `#/news`, `#/editors` | Yangiliklar lentasi, Muharrir tanlovi | saqlash, ulashish |
| `#/category/{Banklar, Fintex, To‘lovlar, Iqtisodiyot, Tahlil, Amaliy izoh}` | Bo‘lim / janr lentasi | saqlash, ulashish |
| `#/ai` | SI (Sun’iy intellekt) | saqlash, ulashish |
| `#/article/{slug}[/ru, /en]` | Maqola: breadcrumb, Asosiy fikrlar, muqova + AI belgisi, inline manba, Telegram CTA, muallif bloki, teglar, tavsiyalar, o‘ng ustun banner + so‘nggi yangiliklar; maqola tili tanlovi | saqlash, ulashish (IG/TG/LinkedIn/havola), o‘qish progressi |
| `#/topics`, `#/topic/{id}` | Mavzular ro‘yxati va mavzu sahifasi (18 ta, shu jumladan company-* tashkilot sahifalari) | kuzatish |
| `#/bank/{id}[/overview, news, products, data, documents, changes]` | Tashkilot profili, 6 ta tab | kuzatish |
| `#/product/{id}`, `#/document/{id}` | Mahsulot va hujjat sahifalari | — |
| `#/data`, `#/data/{dataset}[/{entity}/{from}/{to}]` | Puls Data: jadval, grafik, filtrlar, metodologiya | CSV yuklash, taqqoslash |
| `#/currency/{usd, eur, rub}` | Valyuta: MB kurslari, 32 bank sotadi/sotib oladi, qidiruv, saralash, konvertor, manba va vaqt | qidirish, saralash, konvertatsiya |
| `#/digest/{morning, evening}/{sana}`, `#/digest-archive` | Tongi / Kechki Puls, audio, arxiv (tur + sana) | tinglash, nashr havolasini nusxalash, obuna |
| `#/search?q=` | Qidiruv: maqola, mavzu, tashkilot, mahsulot, data, hujjat; filtrlar (tur, tashkilot, sana, bo‘lim, janr, til) | qidirish |
| `#/saved`, `#/mypuls` | Saqlanganlar; Mening Puls’im (oxirgi tashrifdan beri, tanlovlar, shaxsiy lenta) | — |
| `#/author/{editorial, founder}` | Puls tahririyati; Abdulla Butaev | — |
| `#/premium` | Premium: paketlar (Individual, Jamoa, Data), taqqoslash jadvali | qiziqish bildirish |
| `#/about`, `#/policy`, `#/corrections`, `#/contact` | Axborot sahifalari | — |
| `#/conversion-demo`, `#/analytics` | Ichki demo (Telegram CTA statistikasi): saytga emas, CMS tahlil bo‘limiga o‘tadi | — |
| 404 | Sahifa topilmadi | — |

Global qism: header (puls. logotip, tagline, Telegram tugmasi), menyu (Bosh sahifa, Banklar, Fintex, To‘lovlar, Iqtisodiyot, SI, Puls Data, Mavzular, Fimple logotipi → fimple.co.uk; o‘ngda Premium, Saqlanganlar N, Mening Puls’im, Qidiruv), bozor qatori (MB sanasi, USD/EUR/RUB va o‘zgarish), mavzular qatori, footer (Nashr / Mahsulotlar / Puls haqida). Mobil: hamburger menyu, “Bozor ko‘rsatkichlari va mavzular” yig‘iladigan bloki, rangli 4 ta ulashish ikonkasi.

### V26 da topilgan kichik nosozliklar (dizaynni o‘zgartirmasdan tuzatiladi)

- Premium sahifasidagi “Paketlarni ko‘rish” havolasi `#/premium#plans` ga olib boradi va 404 beradi; haqiqiy URL’da `#plans` anchor sifatida ishlaydi.
- Desktop maqola sahifasida “AI illustratsiya” yorlig‘i rasm ustida emas, sahifaning chap chetida qoladi; rasm ustiga qaytariladi.
- Bosh sahifadagi ba’zi kartalarda rasm o‘rnida bo‘sh kulrang joy: CMSdan rasm kelganda to‘ladi; rasm yo‘q bo‘lsa V26 dagi placeholder qoladi.
- Bank nomlari (Bank A, Payment C), kurslar va dataset qiymatlari shartli: faqat development seed bo‘ladi, nashr qilinmaydi.

## 2. Sayt xaritasi (haqiqiy URL’lar)

Har til uchun prefiks: `/uz`, `/ru`, `/en`. Slug har tilda alohida. Ildiz `/` doim `/uz` ga yo‘naltiriladi (SEO uchun barqaror).

- `/{lang}` — bosh sahifa
- `/{lang}/news` — lenta; `/{lang}/editors` — muharrir tanlovi
- `/{lang}/{bo‘lim}` — banklar, fintex, tolovlar, iqtisodiyot, si
- `/{lang}/janr/{tahlil, amaliy-izoh, intervyu, ...}`
- `/{lang}/{bo‘lim}/{slug}` — maqola (masalan `/uz/banklar/kiberxavfsizlik-talablari-loyihasi`)
- `/{lang}/mavzular`, `/{lang}/mavzu/{slug}`
- `/{lang}/tashkilot/{slug}[/yangiliklar, /mahsulotlar, /data, /hujjatlar, /ozgarishlar]`
- `/{lang}/mahsulot/{slug}`, `/{lang}/hujjat/{slug}`
- `/{lang}/data`, `/{lang}/data/{dataset}`
- `/{lang}/valyuta/{usd, eur, rub}`
- `/{lang}/dayjest/{tongi, kechki}/{YYYY-MM-DD}`, `/{lang}/dayjest`
- `/{lang}/qidiruv?q=`
- `/{lang}/saqlanganlar`, `/{lang}/mening-pulsim` (noindex)
- `/{lang}/authors/{slug}/` (7.1 ga qarang)
- `/{lang}/premium`, `/haqida`, `/tahririy-siyosat`, `/tuzatishlar`, `/aloqa`
- `/admin` — CMS (noindex, yopiq)
- `/sitemap.xml`, `/robots.txt`, `/api/*`

Slug so‘zlari (masalan “tolovlar” yoki “payments”) har til uchun CMSda tarjima qilinadi.

## 3. Komponentlar

**Layout:** SiteHeader, MainNav (+ mobil drawer), LanguageSwitcher, MarketBar, TopicsBar, Footer, RightRail (300 px, breakpoint V26 dagidek), Breadcrumb, Toast, ReaderProgress.

**Kartalar:** LeadStory (Kun markazida), StoryCard (V26 dagi variantlar: katta, o‘rta, ro‘yxat, rasmli/rasmsiz, premium belgisi), LatestList, TimelineList, TopicDossierCard, FollowRow.

**Amallar:** SaveButton, ShareRow (Instagram, Telegram, LinkedIn, havola; desktop va mobil ko‘rinishi V26 dagidek), FollowButton, EmailSubscribe.

**Maqola:** ArticleHeader, KeyPoints (Asosiy fikrlar), CoverFigure (kredit + AI belgisi), RichTextBody (inline manba havolalari), InArticlePromo (mobil, ≥5 xatboshi va ≥250 so‘z, 4-xatboshidan keyin), EndCTA, AuthorBox, TagList, Related (takrorsiz), ArticleLanguageNav.

**Telegram promo:** RailPromo 300×500, MobileFeedPromo 640×300 (6-materialdan keyin), CompactPromo (valyuta/mavzu), EndCTA. Hammasi CMSdagi Placement’dan.

**Data / valyuta:** DataTable (o‘z konteynerida suriladi), Chart (V26 SVG uslubida), DatasetFilters, CsvDownload, CbuRatesTable, BankRatesTable (qidiruv, saralash), Converter, SourceStamp (manba, amal qilish sanasi, olingan vaqt, eskirgan bo‘lsa ogohlantirish).

**Boshqa:** DigestEdition (+ audio), DigestArchiveFilter, SearchForm + natija guruhlari, PremiumPlans, OrgTabs, EmptyState, 404.

## 4. Stack va asoslash

| Qatlam | Tanlov | Nega |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router, React Server Components, TypeScript) | SSR/SSG/ISR: maqola va metadata server HTML’ida; generateMetadata, sitemap, robots, hreflang ichida bor |
| CMS | Payload 3 (Next.js ichiga o‘rnatiladi, `/admin`) | Bir loyiha, bir deploy; field-darajasidagi lokalizatsiya (uz/ru/en), har til uchun alohida draft/publish, versiyalar tarixi, rejalashtirilgan nashr, rollar va server tomondagi access control, Lexical rich-text, media crop/focal point, live preview |
| Baza | PostgreSQL 16 | Doimiy, ishonchli; to‘liq matnli qidiruv (uz/ru/en) dastlab shu yerda |
| Media | S3-mos saqlash (Cloudflare R2 yoki mahalliy S3) + Next Image | Responsive variantlar, aniq o‘lcham, LCP rasm priority, qolganlari lazy |
| CSS | V26 CSS → CSS Modules + tokenlar (CSS variables) | Dizaynni aynan saqlash uchun V26 qiymatlari |
| Ikonkalar | lucide-react (V26 da ham lucide) | Bir xil ko‘rinish |
| Qidiruv | Postgres FTS, keyin kerak bo‘lsa Meilisearch | Boshlash uchun yetarli |
| Fon ishlari | Payload Jobs Queue (rejalashtirilgan nashr, kurslarni olish) | Alohida worker shart emas |
| Saqlash / kuzatuv | Dastlab brauzerda (localStorage, akkauntsiz) | Yangilanganda yo‘qolmaydi; shaxsiy ma’lumot yig‘ilmaydi (8-bo‘lim) |
| Tahlil | O‘zimizning event jadvali (sahifa ko‘rish, CTA ko‘rinishi/bosish, tavsiya bosish) | Haqiqiy raqamlar, soxta statistika yo‘q |
| Testlar | Vitest, Playwright (oqimlar + V26 bilan skrinshot solishtirish) | Tayyorlik mezonlarini avtomatik tekshirish |
| Deploy | Docker; preview uchun Vercel yoki VPS | Production domeni alohida topshiriq |

Versiyalar boshlash kunida rasmiy hujjatlar bo‘yicha qayta tekshiriladi (Payload 4 holati ham).

## 5. Kontent modeli

L = uch tilda (uz/ru/en) lokalizatsiya qilinadigan maydon.

- **Article** — title L, slug L, dek/lead L, body L (rich text, inline manba havolalari), keyPoints L, format (yangilik, dayjest bandi, tahlil, mualliflik, raqam va grafik, amaliy izoh, sharh/taqqoslash, case, intervyu, yangilanish), section, topics[], organizations[], products[], datasets[], documents[], authors[], cover (Media), sources[] (nom, URL, sana), claimType (fakt/fikr/taxmin/kompaniya bayonoti), isPremium, publishedAt, updatedAt (faqat haqiqiy yangilanish), readingTime (avto), seo L, translationStatus L, corrections[], versiyalar tarixi.
- **Author** — ism, slug, rol, bio L, ekspertlik L, foto, ijtimoiy havolalar. Seed: Abdulla Butaev, Puls tahririyati.
- **Section**, **Genre** — nom L, slug L, tartib.
- **Topic** — nom L, slug L, tavsif L, dossye muqovasi, kuzatiladigan.
- **Organization** — nom, turi (bank, to‘lov, fintex, regulyator, xalqaro), profil L, logotip, havolalar.
- **Product** — tashkilot, nom L, tavsif L, shartlar.
- **Document** — tashkilot, nom L, qamrov / shartlar / metodologiya L, fayl, manba.
- **Dataset** — nom L, metodologiya L, manba, birlik, qatorlar (entity, davr, qiymat), grafik turi, CSV eksport.
- **DigestEdition** — tur (tongi/kechki), sana, bandlar (Article + qisqa matn L), audio fayl.
- **ExchangeRate** — manba (CBU / bank), valyuta, sotadi, sotib oladi, amal qilish sanasi, olingan vaqt.
- **Media** — fayl, crop/focal, alt L, kredit, manba, foydalanish huquqi, isAIIllustration.
- **Homepage** (global) — Kun markazida, Muharrir tanlovi, Dossyelar, Tahlil, Amaliy izohlar, Mavzuni kuzating, timeline.
- **Placement** (global) — Telegram promo joylari: matn L, kreativ, faol/yo‘q, qoidalar.
- **SiteSettings** — Telegram havolasi, tagline L, menyu, footer L.
- **SocialPost** — Article, kanal (Telegram/Instagram/LinkedIn), matn, media, holat, adapter holati.
- **ImportItem** — kelajakdagi import uchun kengayish nuqtasi.
- **Users** — admin, muharrir, muallif.
- **Events** (tahlil) — tur, sahifa, joylashuv, vaqt, anonim sessiya.

## 6. CMS dizayni

Payload admin paneli puls. brendi (logo, #0274B6) bilan sozlanadi.

- **Material tahriri:** matn (Lexical) va maydonlar; tepada UZ / RU / EN tablari va har biri uchun holat (yo‘q / draft / tahrirda / tayyor). Inline manba: matnda so‘zni belgilab “Manba” (URL + nashr nomi).
- **Preview:** desktop va mobil live preview (V26 dizaynida), draftlar maxfiy token bilan.
- **Nashr oqimi:** Draft → Tahrirda → Tasdiqlangan → Rejalashtirilgan / Nashr qilingan. Vaqt zonasi Asia/Samarkand (UTC+5). Har nashrda versiya; tuzatish “Tuzatishlar” sahifasiga yoziladi.
- **Tayyorlik tekshiruvi:** sarlavha, lead, Asosiy fikrlar, muqova + alt, muallif, bo‘lim, SEO maydonlari, kamida bitta manba (yangilik uchun), tayyor deb belgilangan har tilning to‘liqligi. Tayyor bo‘lmagan til nashr qilinmaydi va hreflang’ga kirmaydi.
- **Bosh sahifa muharriri:** bloklarga materialni joylash, tartib.
- **Media kutubxonasi:** crop, focal point, alt (3 til), kredit, huquq, AI belgisi.
- **Rollar:** Admin, Muharrir (tasdiq va nashr), Muallif (o‘z draftlari). Ruxsatlar serverda tekshiriladi; 2FA yoki kuchli parol + rate limit.
- **Ijtimoiy tarmoqlar:** Telegram/Instagram/LinkedIn matni va rasmi, preview, tasdiq; dastlab nusxalash / yuklab olish. API ulanmaguncha holat “ulanmagan”, hech qachon “yuborildi” emas.
- **Tahlil paneli:** o‘qishlar, tavsiya bosishlari, Telegram CTA ko‘rinish va bosishlari. Obuna soni sifatida ko‘rsatilmaydi.

## 7. SEO / GEO (asosiy prompt + SEO/GEO/asoschi qo‘shimchasi V1)

Public dizayn o‘zgarmaydi: yangi SEO kartasi, FAQ yoki “Asl manba” bloki qo‘shilmaydi. Mavjud byline, muallif bloki, “Puls haqida” va muallif sahifalari haqiqiy ma’lumot bilan to‘ldiriladi. Reyting, Knowledge Panel yoki AI javobida chiqish kafolatlanmaydi; llms.txt majburiy deb hisoblanmaydi.

### 7.1 URL, canonical, hreflang

- Har til o‘z URL’i va o‘ziga canonical beradi (uch tilni bitta o‘zbekcha URL’ga canonical qilinmaydi). Yagona siyosat: https, host `pulsnotes.uz` (www → 301), oxirida slash (`/uz/banklar/slug/`).
- Hreflang o‘zini va faqat haqiqatan nashr qilingan tarjimalarni ko‘rsatadi; `x-default` → `/uz/`.
- Muallif profili: `/{lang}/authors/abdulla-butaev/` (har tilda bitta profil sahifasi). V26 dagi “Asoschi” havolasi shu profilga olib boradi.
- Slug o‘zgarsa avtomatik 301, Redirects jadvalida tarix saqlanadi, ichki havolalar yangilanadi.
- Sitemap: faqat nashr qilingan, indekslanadigan canonical URL’lar, tillar bilan. `lastmod` va `dateModified` faqat mazmunli yangilanishda o‘zgaradi (banner yoki bosish soni o‘zgarsa emas).
- Draft, preview va `/admin` autentifikatsiya bilan yopiq (noindex xavfsizlik o‘rnini bosmaydi). Nashr qilingan sahifada tasodifiy noindex yoki robots bloki avtomatik tekshiriladi.
- Maqola, bio, metadata va JSON-LD dastlabki server HTML’ida; o‘qish uchun JS, login yoki cookie roziligi shart emas; botlarga alohida mazmun berilmaydi.

### 7.2 Yagona identifikatsiya va JSON-LD generator

Server tomonda umumiy kontent modelidan avtomatik yaratiladi; muharrir raw JSON yoki hreflang yozmaydi (kengaytirilgan override faqat admin, tekshiruv va audit bilan).

| Obyekt | Barqaror `@id` | Qayerda |
| --- | --- | --- |
| puls. (NewsMediaOrganization) | `https://pulsnotes.uz/#organization` | bosh sahifa, Puls haqida, har maqolada publisher; `founder` → Abdulla; `sameAs` → t.me/pulsnotes |
| Abdulla Butaev (Person) | `https://pulsnotes.uz/#person-abdulla-butaev` | uch tildagi profil sahifasi (ProfilePage.mainEntity), u muallif bo‘lgan maqolalar; `sameAs` → LinkedIn |
| Sayt (WebSite) | `https://pulsnotes.uz/#website` | bosh sahifa, har sahifada isPartOf |
| Maqola (NewsArticle / Article, janrga qarab) | sahifa URL’i | headline, description, inLanguage, image, datePublished, dateModified (haqiqiy), author (bylinedagi shaxs yoki tahririyat), publisher |
| BreadcrumbList | — | ko‘rinadigan breadcrumb bilan bir xil |

Shaxs uch tilda bitta ID; har tildagi sahifa o‘z URL’i va metama’lumotiga ega. Entity ID (fragmentli) va sahifa canonical URL’i (fragmentsiz) aralashtirilmaydi. Ichki tekshiruv rollari schema maydonlariga ko‘chirilmaydi.

### 7.3 Muallif, muharrir, asoschi

- Asoschi bo‘lish har maqolaning muallifi bo‘lish emas. Har materialda alohida: **muallif(lar)**, **muharrir**, **nashrga tasdiqlagan**. Byline va JSON-LD author bir xil.
- “Puls tahririyati” nomidan nashr mumkin (author = tashkilot). Soxta muallif yoki tekshiruvchi yaratilmaydi.
- Boshqa muallifning materiali hech qachon avtomatik Abdullaga yozilmaydi.

### 7.4 CMS qo‘shimchalari

- **Sayt SEO sozlamalari (global):** domen va host/slash siyosati, brend nomi, tavsif (3 til), logotip, favicon, rasmiy profillar (Telegram nashrga), asoschi bog‘lanishi, har til uchun bosh sahifa title/description, bo‘lim/mavzu/muallif sahifalari uchun shablonlar, standart OG rasm, robots siyosati, sitemap holati, Search Console tasdiqlash (kalitlar serverda). Soxta yuridik nom, sana, mukofot yoki litsenziya to‘ldirilmaydi.
- **Material muharriri tablari:** Kontent · Tillar · SEO va ulashish · Muallif va manbalar · Nashrga tayyorlik.
- **Material ikki qatlamli:** umumiy (ID, janr, bo‘lim, mavzular, tashkilotlar, muallif/muharrir/tasdiqlovchi, manbalar, tahririy holat) va har til varianti (slug, sarlavha, lead, matn, Asosiy fikrlar, tarjima/tekshiruv holati, SEO title, description, OG title/description/image, alt, caption).
- **Sanalar:** rejalashtirilgan, birinchi nashr, haqiqiy yangilanish, tuzatish izohi. **Indekslash:** publish/index holati, redirect tarixi, sitemapga kirishi.
- **Title va description:** avtomatik boshlang‘ich qiymat, muharrir o‘zgartiradi; SERP va social preview taxminiy; uzunlik faqat maslahat. meta keywords ishlatilmaydi.
- **Faktlar va raqamlar:** muhim fakt uchun manba, manba sanasi, tekshirilgan vaqt, tasdiq holati (ichki maydon; public’da faqat matn ichidagi tabiiy havola). Raqam uchun davr, birlik, taqqoslash bazasi.
- **Bog‘lanishlar:** bank, tashkilot, mahsulot, mavzu bitta ID bilan; teglar, mavzu sahifalari va tavsiyalar shundan. Ichki havola takliflari tahririyat tanlovi bilan qo‘shiladi.
- **AI yordami:** tarjima, metadata va tahrir takliflari faqat taklif; fakt, iqtibos, tajriba o‘ylab topilmaydi; mas’uliyat qaydi saqlanadi.
- **Mualliflar va ekspertlar ekrani:** 3 tilda qisqa va to‘liq bio, foto (yo‘q bo‘lsa sun’iy portret ishlatilmaydi), slug, SEO title/description, ekspertlik yo‘nalishlari, professional havolalar, tajriba faktlari va ularning tasdiq manbasi, ruscha yozilish/alias (muharrir tasdiqlaydi). Yetishmagan fakt bo‘sh qoladi. Profil yangilansa bio/foto hamma joyda yangilanadi, maqolaning tarixiy muallifligi o‘zgarmaydi.
- **Abdulla Butaev seed profili:** “Bank va fintex eksperti · puls. asoschisi”, LinkedIn https://uz.linkedin.com/in/abdulla-butaev, yo‘nalishlar: banklar, to‘lovlar, fintex, moliyaviy mahsulotlar. Qo‘shimcha faktlar (lavozimlar, davrlar, foto, ruscha yozilishi) faqat siz tasdiqlagandan keyin.

### 7.5 Nashrga tayyorlik (serverda ham, rejalashtirilgan nashrda ham)

Natija: **Tayyor / Tuzatish kerak / Tekshirish kerak** (ball yo‘q), har birining sababi va tuzatish yo‘li bilan. Bular puls. tahririyat qoidalari, Google formulasi emas.

- **To‘suvchi:** bo‘sh sarlavha/matn/zarur metadata, slug to‘qnashuvi, noma’lum muallif, noto‘g‘ri canonical, buzilgan JSON-LD, mavjud bo‘lmagan tarjimaga hreflang, tasdiqlanmagan holat yoki ruxsat yo‘q.
- **Ogohlantirish:** umumiy description, juda uzun preview, takror title, yo‘q/sifatsiz alt, zaif ichki bog‘lanish, eskirgan manba, uzoq tekshirilmagan bio.
- **Uch til qoidasi:** odatda uch til birga nashr qilinadi. Bir til tayyor bo‘lmasa nashr to‘xtaydi; vakolatli muharrir sabab yozib istisno qilishi mumkin, shunda faqat nashr qilingan tillar URL/hreflang/sitemapga kiradi.

### 7.6 O‘lchash

- CMSda **SEO ish ro‘yxati:** yetishmayotgan tarjimalar, singan havolalar, profil/metadata muammolari, noindex/canonical xatolari, qayta tekshiriladigan eski materiallar.
- **Search Console** ulanganda: sahifa, til, so‘rov bo‘yicha impressions, clicks, CTR, position; brend va asoschi ismi so‘rovlari alohida. Ulanmagan bo‘lsa “ulanmagan / ma’lumot yetarli emas”, taxminiy son yo‘q.
- AI xizmatlaridan kelgan referral trafik alohida ko‘rsatiladi (bu AI ichidagi barcha tilga olishlarni o‘lchamaydi).

### 7.7 Qo‘shimcha qabul mezonlari

1. Bitta maqola 3 tilda: matn, metadata, canonical, hreflang, JSON-LD har tilda to‘g‘ri.
2. Abdulla muallif bo‘lgan material profiliga bog‘lanadi; boshqa muallifniki unga yozilmaydi; founder aloqasi saqlanadi.
3. Profilning 3 tili bitta Person ID; publisher ID izchil.
4. Byline, bio, JSON-LD mos; LinkedIn shaxsga, Telegram nashrga.
5. Tarjima yo‘q bo‘lsa publish to‘xtaydi; istisnoda soxta til URL’i chiqmaydi.
6. Slug o‘zgarsa 301; canonical, sitemap, ichki havolalar moslashadi.
7. Profil tahriri hamma joyda ko‘rinadi; nashr vaqti o‘zgarmaydi.
8. Draft tashqaridan ochilmaydi, sitemapda yo‘q; maqola JS’siz server javobida bor.
9. Schema.org validator va Google Rich Results Test (imkoni bo‘lmasa “bajarilmagan” deb qayd).
10. Public maket, mobil ulashish va Telegram CTA o‘zgarmagan.

Manbalar (qurish boshida qayta tekshiriladi): Google Search Central (AI qidiruvi, Article, ProfilePage, Organization, hreflang, canonical, page experience), schema.org (founder, Person, NewsMediaOrganization).

### 7.8 Topilish: botlar, indekslar, tashqi signallar (2026-12-07 da qo‘shildi)

Texnik qism poydevor, lekin topilishning o‘zi asosan original kontent va boshqa saytlardagi eslatmalarga bog‘liq. Rasmiy hujjatlar 2026-12-07 da tekshirildi.

**robots.txt (CMS sozlamalarida tahrirlanadi, standart qiymatlar):**

| Bot | Vazifasi | Standart |
| --- | --- | --- |
| Googlebot, Bingbot | Qidiruv indeksi | ruxsat |
| OAI-SearchBot | ChatGPT qidiruvi; bloklansa saytimiz ChatGPT qidiruv javoblarida ko‘rsatilmaydi | ruxsat |
| Claude-SearchBot | Claude qidiruv javoblari uchun indeks | ruxsat |
| PerplexityBot | Perplexity qidiruvi | ruxsat |
| GPTBot, ClaudeBot | Model o‘qitish (training) uchun yig‘ish; qidiruvda ko‘rinishga ta’sir qilmaydi | ruxsat (siz tasdiqladingiz; CMSda alohida o‘chirgich) |
| Google-Extended | Gemini o‘qitish va Search’dan tashqari grounding; Google Search va reytingga ta’sir qilmaydi | ruxsat (alohida o‘chirgich) |
| ChatGPT-User, Claude-User | Foydalanuvchi so‘rovi bilan sahifani ochadi | ruxsat |

AI Overviews / AI Mode Google-Extended bilan emas, Search Console’dagi alohida sozlama bilan boshqariladi. `/admin`, `/api`, draft va preview hamma botlar uchun yopiq (va autentifikatsiya bilan).

**Indekslar va xabar berish:**
- **Bing Webmaster Tools** (sayt tasdiqlash + sitemap) va **IndexNow**: nashr, yangilanish, slug o‘zgarishi va o‘chirishda avtomatik ping (kalit fayli serverda). Bing indeksi Microsoft Copilot’da ishlatiladi; ChatGPT uchun bog‘liqlikni OpenAI rasman tasdiqlamagan.
- **Google News sitemap** (`/news-sitemap.xml`): faqat oxirgi 2 kunda nashr qilingan maqolalar, ko‘pi bilan 1000 ta; `news:name` = “puls.”, har til o‘z `news:language` bilan. Google News’ga kirish avtomatik (Publisher Center 2024-04-25 dan yangi nashr qo‘shmaydi); natija Search Console’ning News hisobotida kuzatiladi.
- Search Console va Bing tasdiqlash kodlari CMSdagi Sayt SEO sozlamalarida.

**Wikidata (qo‘lda, siz yoki tahririyat):** puls. va Abdulla Butaev uchun yozuvlar, faqat tasdiqlangan faktlar va mustaqil manbalar bilan (Wikidata qoidalari bunga qarab yozuvni qabul qiladi yoki o‘chiradi). Yozuvlar paydo bo‘lgach ularning URL’lari JSON-LD `sameAs`ga CMS orqali qo‘shiladi.

**Kontent strategiyasi (tahririyat ishi, tizim qo‘llab-quvvatlaydi):**
- **Original ma’lumot:** Puls Data, bank tariflari taqqoslashi, raqamli tahlillar; har raqamda manba, davr, birlik, CSV. AI javoblari aniq raqam va manbasi bor sahifalarni ko‘proq keltiradi.
- **Rus tili to‘liq sifatda:** mintaqadagi qidiruv va AI so‘rovlarining katta qismi ruscha; RU varianti tarjima emas, to‘liq tahrirlangan matn bo‘lishi kerak.
- **Muntazam nashr:** kuniga bir necha material, Tongi va Kechki Puls har kuni. CMS tahlil panelida nashr ritmi ko‘rinadi.
- **Tashqi eslatmalar:** LinkedIn postlaringiz, boshqa nashrlardagi intervyular, Telegram. Maqoladan LinkedIn/Telegram post tayyorlash (6-bo‘lim) shunga xizmat qiladi.

Hech biri reyting yoki AI javobida chiqishni kafolatlamaydi.

### 7.9 SEO/GEO tadqiqoti bo‘yicha qo‘shimchalar (2026-12-07)

Manba: SEO/GEO tadqiqot hisoboti (https://claude.ai/artifact/WnHM8aB3rk1GSvSXjUjyqy, 3–7-bo‘limlar). V26 dizayni o‘zgarmaydi.

**Ishga tushirishdan oldin:**

| # | Ish | Qayerda |
| --- | --- | --- |
| T1 | Search Console’dagi “Search generative AI features” sozlamasi yoqilgan holda qoladi (AI Overviews / AI Mode uchun shart) | siz, Search Console |
| T2 | Yandex Webmaster: tasdiqlash, sitemap, mintaqa = O‘zbekiston, IndexNow kaliti. CMS robots o‘chirgichlari: YandexBot va YandexAdditional (standart ruxsat). Yandex O‘zbekistondagi qidiruvning taxminan 17,5% i | siz + CMS |
| T3 | robots meta: max-image-preview:large, max-snippet:-1. Nashrga tayyorlik maqolada nosnippet/noindex bo‘lsa nashrni to‘xtatadi | sayt + CMS |
| T4 | Muqova ≥1200 px; JSON-LD image’da 16:9, 4:3, 1:1 variantlar (media crop’dan avtomatik) | media |
| T5 | Premium materiallarda paywall markup: isAccessibleForFree + hasPart | JSON-LD |
| T6 | CDN/WAF (masalan Cloudflare’ning 2026-09-15 dan amaldagi standart sozlamalari) qidiruv botlarini o‘tkazishini tekshirish: loglar va rasmiy IP ro‘yxatlari bo‘yicha 200 javob va SSR HTML | deploy |
| T7 | RSS: har til, bo‘lim va mavzu uchun | sayt |
| T8 | Barcha sanalar +05:00 bilan (Asia/Samarkand) | sayt, JSON-LD, sitemap |
| T10 | O‘zbekcha normallashtirish: matnda U+02BB (o‘, g‘); sayt qidiruvi o‘ / o' / o‘ va kirill yozuvini bir xil topadi; slug’lar ASCII; lug‘at atamalari uchun alias’lar | qidiruv, CMS |
| T13 | Organization alternateName faqat haqiqiy ishlatiladigan nomlar | JSON-LD |

**2-bosqich:** T9 Dataset JSON-LD va CSV litsenziyasi (CC BY 4.0, Abdulla tasdiqladi 2026-12-07); T11 “jonli sahifa” turi (doimiy URL, joriy holat + sanali yangilanishlar jurnali); T12 CMSda bot loglari paneli. Keyinroq, ma’lumot talabni ko‘rsatsa va siz qaror qilsangiz: o‘zbek kirill (uz-Cyrl) versiyasi.

**O‘lchash (7.6 ga qo‘shimcha):** Bing Webmaster AI Performance, Yandex (Alisa) AI ko‘rinishi, analitikada alohida “AI referral” kanali, oylik qo‘lda tekshiruv paneli (20 savol × 3 til × 5 assistent, usul va cheklovi bilan qayd).

**Sayt tashqarisida:** Telegram postlari va “Puls haqida” matnida Google Preferred Sources havolasi (google.com/preferences/source?q=pulsnotes.uz); boshqa nashrlarda ekspert izohlari; YouTube 2-bosqichda.

## 8. Tashqi bog‘liqliklar va ochiq savollar

| Narsa | Nima kerak | Holat |
| --- | --- | --- |
| GitHub repo | ButaevAA/pulsmedia (private) | ochildi |
| Hosting / deploy | Preview uchun server yoki Vercel; production keyin | kerak |
| PostgreSQL | Managed (Neon/Supabase) yoki serverda | kerak |
| Media saqlash | Cloudflare R2 yoki S3 akkaunt | kerak |
| Valyuta kurslari | MB: cbu.uz rasmiy JSON (bepul). Bank kurslari: rasmiy manba yo‘q | qaror kerak |
| Email dayjest obunasi | Email servis | keyin |
| Telegram/LinkedIn/Instagram API | Bot token, LinkedIn app, Meta app | keyingi bosqich |
| Shaxsiy ma’lumot | “Shaxsiy ma’lumotlar to‘g‘risida”gi qonun fuqarolar ma’lumotini O‘zbekistondagi serverda saqlashni talab qiladi; 1-bosqichda o‘quvchi akkaunti yo‘q | eslatma |
| RU/EN tarjimalar | Kim tarjima qiladi | qaror kerak |
| Domen pulsnotes.uz | DNS (production bosqichida) | keyin |

**Til almashtirgich (tasdiqlandi, 2026-12-07):** header menyusining o‘ng tomonida, Qidiruvdan keyin, mavjud uslubda kichik “UZ” tanlovi (UZ / RU / EN). Maqola ichidagi til tanlovi ham saqlanadi. Tarjimasi tayyor bo‘lmagan sahifada boshqa tilga o‘tilsa, o‘sha tilning bo‘lim yoki bosh sahifasi ochiladi.

## 9. Qurish bosqichlari

1. **Asos:** Next.js + Payload + Postgres, Docker, CI, V26 CSS’dan tokenlar, 12 ta rasmni optimallashtirilgan fayllarga chiqarish, V26 bo‘yicha skrinshot etalonlari.
2. **Sayt qobig‘i:** header, menyu (+ mobil), til tanlovi, bozor va mavzular qatori, footer, `/uz /ru /en` marshrutlari, 404.
3. **Kontent modeli + CMS:** kolleksiyalar, rollar, nashr oqimi, rejalashtirish, media, preview, tayyorlik tekshiruvi; V26 materiallaridan development seed.
4. **Asosiy sahifalar:** bosh sahifa, lenta, bo‘limlar, SI, maqola, muallif, mavzular, tashkilot, mahsulot, hujjat.
5. **Foydalanuvchi amallari:** saqlash, kuzatish, Mening Puls’im, ulashish, qidiruv + filtrlar.
6. **Data va valyuta:** Puls Data, valyuta sahifasi, MB kurslari importi, konvertor, eskirganlik ogohlantirishi.
7. **Dayjestlar:** Tongi/Kechki Puls, arxiv, audio.
8. **Telegram promolar va tahlil:** joylashuv qoidalari, CTA event’lari, CMS tahlil paneli.
9. **SEO/GEO:** metadata, JSON-LD, sitemap, hreflang, redirectlar.
10. **Premium, axborot sahifalari, ijtimoiy post tayyorlash (eksport).**
11. **Sifat:** 5 kenglikda V26 bilan solishtirish, Playwright oqimlari (CMS → 3 til → preview → tasdiq → nashr → sayt), Lighthouse, a11y; README, `.env.example`, seed/migratsiya, yopiq preview.

Taxminiy muddat: yopiq preview gacha 5–7 hafta.

## 10. Hozircha doiradan tashqarida

Premium to‘lov va pulli ruxsat, monitoring workerlari, avtomatik nashr, ijtimoiy tarmoqqa haqiqiy post yuborish, production deploy.

## 11. Kontent va funksiya qo‘shimchalari (2026-12-07 da tasdiqlandi)

V26 dizayni va menyusi o‘zgarmaydi. V26 da shabloni yo‘q yangi sahifa turlari mavjud V26 layout va komponentlaridan yig‘iladi (yangi vizual uslub yaratilmaydi).

| Qo‘shimcha | Qanday quriladi | V26 shabloni | Bosqich |
| --- | --- | --- | --- |
| Yangi mavzular: Kredit va ipoteka, Kriptovalyuta va raqamli aktivlar, Regulyatsiya (MB qarorlari), Kartalar va P2P o‘tkazmalar, IPO va fond bozori; tadqiqotdan: Firibgarlik va karta xavfsizligi, Pul o‘tkazmalari, Stavka va inflyatsiya (Islomiy moliya va BNPL/nasiya V26 da allaqachon bor). O‘xshash mavzular tahririyat qarori bilan birlashtirilishi mumkin | Topic kolleksiyasiga seed (3 tilda). Mavzular qatorida qaysilari chiqishi va tartibi CMSdan; qator V26 dagi sig‘imda qoladi, qolganlari /mavzular sahifasida | Mavzular qatori, mavzu sahifasi | 3–4 |
| “Raqamda” rubrikasi: haftalik bitta raqam va izohi | Article formati “raqam va grafik” + rubrika; maydonlar: raqam, birlik, davr, taqqoslash bazasi, manba; Dataset’ga bog‘lanadi | Maqola + Puls Data grafigi | 4, 6 |
| Bank mahsulotlari taqqoslashi (depozit, karta, kredit) | Yangi Comparison turi: Product’lar jadvali, filtr/saralash, “amal qilish sanasi va manbasi”, eskirganlik ogohlantirishi; doimiy URL (/uz/taqqoslash/depozitlar/) | Valyuta sahifasidagi bank jadvali + Puls Data jadvali | 6 |
| Lug‘at (glossariy): “BNPL nima?”, “Murobaha nima?” | Yangi GlossaryTerm kolleksiyasi: atama, qisqa ta’rif, to‘liq izoh, misol, tegishli mavzu va materiallar, 3 tilda alohida slug (/uz/lugat/bnpl/, /ru/slovar/bnpl/, /en/glossary/bnpl/); JSON-LD DefinedTerm; maqola matnida atamaga havola taklifi | Axborot sahifasi (Tahririy siyosat) + mavzu kartalari | 4 |
| MB qarorlari va qonunlar tushuntirishi (“Bu siz uchun nimani anglatadi”) | Article formati “amaliy izoh” + Regulyatsiya mavzusi; Document’ga (qaror matni, manba) bog‘lanadi; Asosiy fikrlar shu savolga javob beradi | Maqola + hujjat sahifasi | 4 |
| MB kurslari cbu.uz’dan avtomatik | Payload Jobs: rasmiy cbu.uz JSON’dan har kuni (va kun davomida bir necha marta) olish, ExchangeRate’ga yozish, manba va olingan vaqtni ko‘rsatish; olish muvaffaqiyatsiz bo‘lsa eski kurs “joriy” deb ko‘rsatilmaydi | Valyuta sahifasi, bozor qatori | 6 |
| Tongi Puls Telegram’ga bir vaqtda | DigestEdition nashr bo‘lganda Telegram matni avtomatik tayyorlanadi (SocialPost). 1-bosqich: CMSda nusxalash/eksport; bot token berilgach: rejalashtirilgan vaqtda avtomatik yuborish, holat haqiqiy javobga qarab | — (CMS ichida) | 7, keyin API |
| Tashkilot sahifalari avtomatik to‘ldiriladi | Materialga Organization bog‘langanda tashkilot sahifasining Yangiliklar/Mahsulotlar/Hujjatlar/Data tablari avtomatik yangilanadi; muharrir matnda tashkilot nomini kiritsa bog‘lash taklif qilinadi; sahifa title/description shablondan (“Kapitalbank yangiliklari — puls.”) | Tashkilot sahifasi (6 tab) | 3–4 |

Kontent modeliga qo‘shiladi: **Comparison** (tur, mahsulotlar, ustunlar, amal qilish sanasi, manba), **GlossaryTerm** (yuqoridagi maydonlar), Article’ga **rubric** maydoni. Bank mahsulot stavkalari ham shartli seed’dan emas, haqiqiy tekshirilgan manbadan kiritiladi.
