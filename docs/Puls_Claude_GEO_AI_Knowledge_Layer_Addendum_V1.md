# PULS — GEO & AI Knowledge Layer
## Claude uchun qo‘shimcha implementation master prompt (V1.0)

**Loyiha:** puls. / pulsnotes.uz  
**Sana:** 2026-12-10  
**Topshiriq turi:** mavjud sayt va CMS uchun incremental implementation  
**Tillar:** O‘zbek (uz), English (en), Русский (ru)  
**Maqsad:** Puls'ni odamlar va AI qidiruv tizimlari uchun ishonchli, o‘qilishi oson va tekshiriladigan O‘zbekiston hamda Markaziy Osiyo moliya axboroti manbasiga aylantirish.

---

## 1. Claude uchun vazifa va ish rejimi

Sen ushbu loyihada Senior Full-Stack Architect, Technical SEO Engineer, GEO Engineer, Data Architect, QA Engineer va Product Engineer rollarida ishlaysan.

Bu hujjat Puls uchun avval berilgan master prompt, PRD, dizayn va CMS talablariga **qo‘shimcha** hisoblanadi. Mavjud loyihani noldan yaratma. Avval repository, frontend, backend, CMS, database schema, routing, localization, deployment va analytics holatini o‘rgan. Mavjud ishlaydigan funksiyalar, puls. brendi, tasdiqlangan dizayn, navigatsiya, maqolalar, admin interfeys, integratsiyalar va nashr jarayonlarini saqla.

Quyidagi talablarni hozir qurilayotgan mahsulot ichiga birlashtir. Har bir yangi modulni mavjud stack va conventions bilan moslashtir. Mavjud funksiyadan foydalanish mumkin bo‘lsa, ikkinchi parallel modul yaratma. Kod, migrations, configuration, tests va hujjatlarni real repository ichida amalga oshir; faqat konsept yoki mockup bilan cheklanma.

Agar tashqi infratuzilma yoki credential yetishmasa, loyihada ishlaydigan integration adapter va konfiguratsiya tayyorla, aniq blocker va deploy qadamlari yoz. Ruxsatsiz DNS, production deployment, billing yoki mavjud kontentga destruktiv o‘zgarish kiritma. Demo va production holatini aniq ajrat. Soxta KPI, crawler loglari, manbalar, maqolalar yoki muvaffaqiyatli integratsiyalar yaratma.

## 2. Scope: Puls uchun 8/10 va undan yuqori baholangan yechimlar

Baholar Puls uchun oldingi strategik baholashdan olingan. Ular Google/OpenAI ranking ballari yoki kafolatlangan trafik prognozi emas.

| ID | Yechim | Puls uchun baho | Bosqich |
|---|---|---:|---|
| GEO-01 | SEO + GEO native CMS | 10/10 | P0 |
| GEO-02 | Original moliyaviy Knowledge Base | 10/10 | P0 |
| GEO-03 | Bank va fintex datasetlari | 10/10 | P0 |
| GEO-04 | AI crawler access konfiguratsiyasi | 10/10 | P0 |
| GEO-05 | GEO Analytics | 10/10 | P0 |
| GEO-06 | Bir xil URL orqali Markdown delivery | 8.5/10 | P1 |
| GEO-07 | Public Data API | 8.5/10 | P1 |
| GEO-08 | agents.pulsnotes.uz Knowledge Hub | 8/10 | P1, experimental discovery |

P0 va P1 ushbu topshiriq doirasiga kiradi: ustuvorlik bajarish tartibini bildiradi, scope'dan chiqarishni emas. MCP server, llms.txt, faqat botlarga mo‘ljallangan boshqa mazmundagi sahifalar va DNS-only GEO yechimi scope'dan tashqarida. Subdomen uchun DNS faqat texnik ulanish sifatida kerak.

## 3. Arxitektura: One Source of Truth

```mermaid
flowchart TD
    A[Puls CMS: Editorial and fact verification] --> B[(Unified content and knowledge database)]
    B --> C[Main website: HTML, UZ EN RU]
    B --> D[Same canonical URL: Markdown representation]
    B --> E[agents.pulsnotes.uz: Public Knowledge Hub]
    B --> F[api.pulsnotes.uz: Public read-only API]
    C --> G[Search and AI discovery]
    D --> G
    E --> G
    F --> H[Explicit external integrations]
    C --> I[GEO Analytics]
    D --> I
    E --> I
    F --> I
```

Maqola, tarjima, fakt, manba, dataset va entity ma’lumotlari yagona data modeldan olinadi. HTML, Markdown va JSON bir xil tasdiqlangan ma’lumotni turli ko‘rinishda yetkazadi. Bot va inson uchun faktlar, xulosalar, manbalar va amaldagi sanalar mazmunan bir xil bo‘lishi shart. Tahrir yoki tuzatish barcha tegishli ko‘rinishlarga tarqaladi. Public API va Knowledge Hub AI xizmatlari tomonidan avtomatik ishlatilishi yoki indekslanishi kafolatlanmaydi.

## 4. GEO-01 — SEO + GEO native CMS (10/10)

### 4.1 Technical SEO

- Public maqola va knowledge sahifalarida SSR yoki statik pre-rendered HTML; asosiy matn JavaScript ishlamasa ham mavjud bo‘lsin.
- Har bir indexable sahifa uchun unique title, meta description, H1, canonical URL, Open Graph va social metadata.
- Mavjud URL strategiyasini saqla. Uch til uchun alohida URL, self-canonical, reciprocal `hreflang` (`uz`, `en`, `ru`; `x-default` zarur bo‘lsa). Tarjimalar bir-biriga canonical qilinmasin.
- XML sitemap index, content sitemaps, News Sitemap (faqat mos yangiliklar va oxirgi ikki kun qamrovi), haqiqiy `lastmod`, RSS/Atom mavjud bo‘lsa saqlash va yangilash.
- `robots.txt`, index/noindex policy, HTTP status, pagination va redirect tekshiruvlari; 404/410 to‘g‘ri ishlasin.
- Bing/Yandex/IndexNow qo‘llab-quvvatlash: verified key file, publish/update/delete queue, retry va log. IndexNow yuborilishi indeksatsiya kafolati emas.
- Core Web Vitals, mobil moslik, semantic HTML, heading hierarchy, alt text, accessibility, sitemap va structured-data validation.
- Google Search Console, Bing Webmaster Tools va Yandex Webmaster uchun mavjud ownership verification imkoniyatlarini saqla yoki config orqali qo‘sh; credential bo‘lmasa pending ko‘rsat.

### 4.2 Structured data

JSON-LD ni sahifa mazmuniga mos dinamik generatsiya qil:

- `NewsArticle` — yangiliklar; `Article` — tahlil va tushuntirishlar.
- `Organization` / `NewsMediaOrganization` — puls. nashriyoti uchun; `Person` — haqiqiy muallif va tahrirchi uchun.
- `BreadcrumbList`, zarur bo‘lsa `Dataset` va mos entity turlari (masalan `BankOrCreditUnion`).
- `headline`, `description`, `datePublished`, haqiqiy `dateModified`, `author`, `publisher`, `image`, `mainEntityOfPage`, `inLanguage` kabi tegishli xususiyatlar.
- Strukturali ma’lumotlar foydalanuvchiga ko‘rinadigan sahifaga mos bo‘lsin. Soxta review, rating, credential, tashkilot yoki muallif ma’lumotini qo‘shma.

Muallif profili: Abdulla Butaev — bank va fintex eksperti/konsultant; LinkedIn, TG va boshqa tasdiqlangan profil URLlari mavjud konfiguratsiyadan olinadi. Har bir maqolada haqiqiy muallif va ekspert review holati aks etsin; barcha AI draftlarni avtomatik ravishda muallif tasdiqlagan deb belgilama.

### 4.3 Editorial SEO/GEO workflow

Mavjud Puls tahririy uslubi va K1–K10 formatlarini saqla. CMS'ga quyidagilarni qo‘sh yoki mavjud maydonlarni kengaytir:

- Har til uchun tabiiy title, summary, body, slug, meta description, image alt, SEO metadata.
- Asosiy savol/intent, target entity, mavzu kategoriyasi, geographic coverage, related entities.
- Faktlar va raqamlar: qiymat, birlik, valyuta, davr, manba URL, hujjat sanasi, dalil locator (sahifa/jadval/band mavjud bo‘lsa).
- Voqea sanasi, e’lon sanasi, kuchga kirish sanasi va oxirgi tekshiruv sanasi alohida.
- Birlamchi va ikkilamchi manbalarni ajratish; fakt, hisob-kitob, ekspert bahosi va prognozni belgilash.
- Tabiiy qisqa javob / lead, asosiy fikrlar, zarur joyda FAQ, bog‘liq maqolalar. Sun’iy FAQ yoki keyword stuffing yo‘q.
- Tarjimalarda fakt, raqam, status va manbalar bir xil; tilga mos ifoda, transliteratsiya va atamalar.
- Draft → fact check → translation QA → SEO/GEO QA → human approval → publish → correction/update.

### 4.4 CMS SEO/GEO Quality Gate

Har til versiyasiga alohida SEO va GEO bahosi (0–10). Har ikki baho kamida **9/10** bo‘lmaguncha publish bloklansin; tahrirchiga aniq kamchiliklar va tuzatish vazifalari berilsin. Major factual error, missing required primary evidence, incorrect translation, invalid canonical yoki indexability blocker ballga qaramasdan publish'ni bloklaydi. Audit log saqlansin.

| SEO mezoni | Ball |
|---|---:|
| Search intent va foydali, original mazmun | 2.0 |
| Title, description, H1 va semantic structure | 1.5 |
| Crawlability, canonical, indexing va hreflang | 2.0 |
| Structured data va metadata mosligi | 1.5 |
| Internal links, media, mobile/accessibility | 1.0 |
| Muallif, manba, freshness va ishonchlilik | 2.0 |
| **Jami** | **10.0** |

| GEO mezoni | Ball |
|---|---:|
| Savolga aniq va kontekstli javob | 2.0 |
| Birlamchi manbalar va claim-level evidence | 2.5 |
| Fakt, birlik, davr, entity va status aniqligi | 2.0 |
| Original qiymat, ekspertlik va metodologiya | 1.5 |
| Mashina o‘qishi va semantik tuzilma | 1.0 |
| Dolzarblik, tuzatish va til mosligi | 1.0 |
| **Jami** | **10.0** |

Bu Puls ichki QA rubric'i, platformalarning rasmiy ranking algoritmi emas. Avtomatik checks va tahrirchi bahosini alohida saqla. Noma’lum dalilni AI o‘ylab topmasin. Qisqa yangilikka majburan uzun tahlil, FAQ yoki qo‘shimcha kalit so‘z yuklama. `SEO score`, `GEO score` va baholash izohlari admin preview'da ko‘rinsin; public sahifada sun’iy marketing badge sifatida chiqmasin.

## 5. GEO-02 — Puls Financial Knowledge Base (10/10)

Mavjud CMS ichiga entity-driven bilimlar bazasi qo‘sh. Quyidagi entity turlari va template'lar minimal scope:

| Entity | Asosiy atributlar |
|---|---|
| Bank | Legal name, brand, country, license/status, regulator, website, ownership (tasdiqlangan bo‘lsa), mahsulotlar, historical indicators, sources |
| Fintech | Legal/brand name, country, category, license/status if applicable, services, website, sources |
| Payment system | Operator, rails, supported use cases, fees and effective dates, source |
| Regulation | Official identifier, issuing authority, adoption/publication/effective dates, status, original document link, affected entities |
| Financial product | Provider, product type, terms, fees, limits, currency, effective date, eligibility, source |
| Statistic | Metric, observation period, value, unit, currency, geography, methodology, source |
| Research | Author, methodology, period, limitations, datasets, publication date |
| Glossary | Definition, aliases, UZ/EN/RU explanations, examples, sources |

Entity ID barqaror bo‘lsin. Alias va transliteratsiya orqali Open Bank/Openbank kabi variantlarni bitta entity bilan bog‘lash mumkin bo‘lsin. Tarjima yozuvlari entity ID orqali bog‘lansin; faktlar qayta nusxalanmasin. Maqoladan tegishli entity, regulation, dataset va oldingi yangilikka internal link berilsin. Entity sahifasidan latest news, history, indicators, sources va related entities ko‘rinsin.

Boshlang‘ich kontent faqat mavjud tasdiqlangan Puls materiallari yoki rasmiy manbalardan olinadi. Banklar soni va boshqa raqamlar qotirib qo‘yilmasin. Markaziy bank reyestri, Lex.uz, Openinfo, statistika organlari, bankning rasmiy hisobotlari kabi manbalarga ustuvorlik ber. Yetishmagan qiymat `null`/`unknown` bo‘lsin, nol yoki taxminiy fakt emas.

## 6. GEO-03 — Original bank va fintex datasetlari (10/10)

Dataset registry va versioned observations yarat. Birinchi qo‘llanadigan datasetlar:

- Bank aktivlari, kreditlar, depozitlar, kapital, sof foyda va NPL — manba va davr kesimida.
- To‘lov tizimlari, tranzaksiyalar, kartalar va raqamli xizmatlar statistikasi — manba ruxsat bergan darajada.
- Mahsulotlar va tariflar tarixiy taqqoslanishi: effective date, provider, operation type, currency va limits.
- Litsenziyalar va muhim regulatory events tarixiy reyestri.

Har bir datasetda description, coverage, methodology, unit, source, published_at, updated_at, version, license/usage rights va limitations bo‘lsin. CSV/JSON export, human-readable HTML table va barqaror dataset landing page yarat. Schema.org `Dataset` faqat mos ochiq dataset sahifasida. Hisob-kitoblar (masalan market share, YoY, foiz bandi) formula va inputlar bilan saqlansin; turli davr va birliklar majburan birlashtirilmasin. Import validation, duplicate detection, revision history va human approval bo‘lsin. Maxfiy yoki litsenziyasi ruxsat bermagan ma’lumotni public export qilma.

## 7. GEO-04 — AI crawler access (10/10)

Public kontentni search crawlers uchun ochiq, private kontentni haqiqiy authorization bilan himoyalangan holatda saqla. `robots.txt` maxfiylik himoyasi emas.

Search/retrieval agentlar uchun amaldagi rasmiy hujjatlarga muvofiq konfiguratsiyani tekshir: Googlebot, Bingbot, Yandex, OAI-SearchBot, Claude-SearchBot, Claude-User, PerplexityBot, zarur bo‘lsa ChatGPT-User va Perplexity-User. User-initiated fetcherlar bilan indexing crawlers bir xil vazifani bajarmaydi. Har bir host o‘z robots policy'siga ega.

Training uchun alohida policy: GPTBot, ClaudeBot, Google-Extended va boshqa amaldagi training/control agentlari bo‘yicha owner qarorini config orqali boshqar. Qidiruv uchun ruxsatni training consent bilan aralashtirma. Owner qarori yo‘q bo‘lsa mavjud policy'ni saqla va review flag yarat; ruxsatsiz training access'ni kengaytirma.

Cloudflare/WAF yoki hosting bot filter'larida verified crawlerlar xato bloklanmasin; broad allowlist yoki User-Agent spoofing'ga ishonma. Rasmiy IP ranges/reverse DNS yoki platformaning verified bot mexanizmidan foydalan. CDN cache, rate limit, origin security va bot verification testlarini yoz. `robots.txt`, sitemap, HTML va Markdown endpointlari uchun HTTP 200 va content-type tekshirilsin.

## 8. GEO-05 — GEO Analytics (10/10)

Mavjud admin dashboard'ga GEO Analytics modulini qo‘sh. Real data yo‘q bo‘lsa `No data / Not connected / Not measured` holati ko‘rsatilsin.

### 8.1 KPI va hisoblash

| KPI | Ta’rif |
|---|---|
| AI Citation Rate | Puls URL'i citation bo‘lgan valid AI javoblari / barcha valid javoblar |
| Brand Mention Rate | Puls brendi aniqlangan valid javoblar / barcha valid javoblar |
| Citation Share | Puls citationlari / tanlangan benchmark doirasidagi jami citationlar |
| Citation Accuracy | Tekshirilgan citationlarda to‘g‘ri URL va dalil mosligi / tekshirilgan citationlar |
| AI Crawl Requests | Verified AI crawler so‘rovlari, host/path/status bo‘yicha |
| Markdown Fetch Rate | Muvaffaqiyatli Markdown javoblari / Markdown so‘ralgan eligible requests |
| AI Referral Sessions | Aniqlash mumkin bo‘lgan AI referral source'dan kelgan sessions |
| Content Freshness | Nashrdan keyin benchmarkda birinchi citationgacha kuzatilgan vaqt |
| GEO/SEO QA | Har til bo‘yicha score distribution, blockers va publish pass rate |

Citation va referralni crawler request bilan aralashtirma. Faqat User-Agent asosidagi traffic'ni verified deb ko‘rsatma. Denominator nol bo‘lsa N/A. Citation bo‘lmagan testlarni yo‘qotma; hali citation kuzatilmagan sahifalarni freshness tahlilida censored/unknown sifatida saqla. Referrer yo‘q bo‘lgan AI traffic to‘liq aniqlanmasligi mumkin.

### 8.2 Data sources va benchmark

- Server/CDN loglari, first-party analytics, Search Console, Bing Webmaster Tools AI Performance (ruxsat va amaldagi export/API imkoniyatlari doirasida), Yandex Webmaster.
- Platforma qoidalariga mos manual yoki API-based prompt testing; ChatGPT, Gemini, Claude, Perplexity, Copilot bo‘yicha faqat mavjud ruxsatli connector/API. Consumer UI natijasi API natijasiga teng deb olinmasin.
- 300 ta savolga mo‘ljallangan benchmark registry (UZ/EN/RU, har til uchun 100 — boshlang‘ich taklif), banklar, fintex, to‘lovlar, islomiy moliya, qonunchilik, statistika va mahsulotlar bo‘yicha.
- Har run: platforma, model, search mode, locale, timestamp, prompt ID, response status, citations, brand mentions, accuracy review va test group.
- Filtrlar: period, language, platform, entity, topic, URL, control/treatment. Export CSV; real data asosida trends.

Barcha 300 savol sifatli tasdiqlanmaguncha registry'ni complete deb ko‘rsatma; mavjud savollarni import qil, yetishmaganini draft queue'ga chiqar. API xarajatlari uchun configurable quota va rate limit. API key faqat server secrets'da.

## 9. GEO-06 — Same-URL Markdown for Agents (8.5/10)

Maqolaning mavjud canonical URL'ida HTTP content negotiation qo‘sh. HTML default bo‘lib qoladi. `Accept: text/markdown` aniq so‘ralganda Markdown javob berish Cloudflare Markdown for Agents orqali yoki mavjud hosting uchun application-level renderer orqali amalga oshirilsin. Cloudflare feature eligibility va tarifini real account/config orqali tekshir; tasdiqsiz tarif yoki faollashtirish da’vo qilma.

```bash
curl -i https://pulsnotes.uz/<existing-article-path> -H 'Accept: text/html'
curl -i https://pulsnotes.uz/<existing-article-path> -H 'Accept: text/markdown'
```

Markdown response uchun `Content-Type: text/markdown; charset=utf-8`, `Vary: Accept` va formatga mos cache key/ETag. HTML default uchun to‘g‘ri `Content-Type`. Cache cross-contamination bo‘lmasin; wildcard Accept odatiy HTML olsin. Qaysi format berilishini faqat User-Agent'ga bog‘lama.

Markdown maqola title, lead, author, datePublished/dateModified, content, tables, units, image alt (mos bo‘lsa), original sources va canonical URL'ni saqlasin. Navigation, cookie banner va reklama boilerplate'ni chiqarib tashlash mumkin, lekin maqolaning muhim mazmuni, ogohlantirish va cheklovlari yo‘qolmasin. Har tilda ishlasin. Hidden keyword va bot-only claim bo‘lmasin.

Cloudflare conversion sifati past bo‘lsa, deterministic renderer ishlat; ikkita alohida editorial body saqlama. Markdown fetch muvaffaqiyatli bo‘lishi GEO citation ko‘payishi isboti emas. Analytics orqali actual adoption'ni o‘lcha.

## 10. GEO-07 — Public Data API (8.5/10)

Read-only, versioned JSON API. Tavsiya etilgan host `api.pulsnotes.uz`; DNS tayyor bo‘lmaganda mavjud app ichida `/api/v1/` fallback. Mavjud API naming conventions ustun.

| Method | Tavsiya etilgan path | Vazifa |
|---|---|---|
| GET | `/v1/entities` | Entity search/filter/pagination |
| GET | `/v1/entities/{id}` | Entity profile, sources, canonical URL |
| GET | `/v1/articles` | Published article index, language/topic/date filters |
| GET | `/v1/articles/{id}` | Localized public article + verified facts |
| GET | `/v1/datasets` | Dataset registry |
| GET | `/v1/datasets/{id}` | Dataset metadata, version, source |
| GET | `/v1/datasets/{id}/observations` | Filterable historical observations |
| GET | `/v1/regulations` | Regulatory index |
| GET | `/v1/search` | Public knowledge search |
| GET | `/openapi.json` | Machine-readable OpenAPI specification |

`lang=uz|en|ru`, pagination, filters, stable IDs, ISO 8601 dates, explicit currency/unit, provenance/source_url, status, canonical_url, updated_at. Published-only access, input validation, request quotas, caching, CORS policy, response size limits, structured errors, monitoring, abuse protection. No private draft, editor identity data, secrets yoki internal CMS API exposure. API hujjati va real curl example'lar public developer page'da bo‘lsin. API avtomatik ravishda ChatGPT yoki Gemini bilan bog‘lanadi deb da’vo qilma.

## 11. GEO-08 — agents.pulsnotes.uz (8/10)

Public Knowledge Hub yarat. Bu asosiy saytning nusxasi yoki AI'ga yashirin, boshqacha fakt beradigan sayt emas. Browser va agent ikkalasi ham foydali kontentni ko‘ra olsin.

Tavsiya etilgan routes (mavjud routing bilan moslashtir): `/banks`, `/fintech`, `/payments`, `/statistics`, `/regulations`, `/islamic-finance`, `/research`, `/glossary`, `/datasets`, `/questions`, `/about`, `/openapi.json` (API docs manziliga link yoki mos redirect).

Knowledge Hub'da entity navigation, search, source links, as-of dates, status, dataset downloads, methodology, language switch va main site links bo‘lsin. Agar Knowledge Hub'dagi sahifa asosiy sayt sahifasining aynan nusxasi bo‘lsa, redirect yoki mos canonical strategiyasidan foydalan. Mustaqil foydali knowledge sahifalari o‘z canonical URL'iga ega bo‘lsin. Cross-host sitemap/ownership shartlarini tekshir. Hub'da haqiqiy kontent yetarli bo‘lmagan placeholder sahifalar indekslanmasin.

DNS: `agents` va `api` uchun mos CNAME/A record faqat real hosting target aniqlangandan keyin. HTTPS/TLS, host routing, origin protection, per-host robots/sitemap va monitoring. DNS'ga maxsus GEO TXT record yoki AI routing ranking mexanizmi sifatida qarama. Main site footer/topic pages orqali Hub'ni tabiiy discoverable qil. AI platformalar ushbu subdomenni nomi sabab avtomatik topishi isbotlanmagan.

## 12. Database va CMS integratsiyasi

Mavjud schema'ni audit qil; quyidagi logical model'ni kerak bo‘lsa migrations bilan qo‘sh. Bu majburiy physical table naming emas.

```text
articles, article_translations, article_versions
entities, entity_translations, entity_aliases, entity_relationships
sources, source_documents, factual_claims, claim_sources
article_entities, article_claims
datasets, dataset_versions, observations
regulations, financial_products, product_terms
seo_geo_audits, editorial_reviews, publish_events
crawler_requests_aggregated, analytics_daily
benchmark_prompts, benchmark_runs, benchmark_responses, benchmark_citations
```

FK, unique constraints, indexes, revision history, timestamps va published-state filters. Public queries faqat approved data'ni o‘qisin. Migrations non-destructive, reversible yoki documented rollback. Existing articles va translations saqlansin. Admin permissions: author/editor/reviewer/admin; public API read-only; human approval talablarini bypass qilma. Content invalidation HTML, Markdown, sitemap, dataset landing va API cache'ga tarqalsin.

CMS navigatsiyasida mavjud bo‘limlarga mos `Knowledge Base`, `Datasets`, `Sources`, `SEO/GEO QA`, `GEO Analytics`, `Crawler settings`, `API & Distribution` ekranlari bo‘lsin. Mavjud dizayn tizimi va responsive layout saqlansin.

## 13. Implementation tartibi va eksperiment

1. Repository audit va gap analysis: mavjud/missing/partial talablar, integration points, risk va migration plan. So‘ng implementation'ni shu sessiyada davom ettir; auditning o‘zi bilan to‘xtama.
2. P0: SEO/GEO native CMS, entity/data schema, public pages, datasets, crawler controls, analytics foundations, QA gate.
3. P1: same-URL Markdown, API, Knowledge Hub va tegishli admin/hosting integration.
4. Automated tests, security review, performance review, three-language checks, deployment checklist va documentation.
5. GEO experiment: boshlang‘ich baseline yig‘ish, mavzu/davr/sifat bo‘yicha mos sahifalarni control va treatment'ga ajratish. Ikkala guruhda SEO/GEO foundation bir xil; treatment'da Markdown qo‘shiladi. Subdomen/Knowledge Hub ta’sirini alohida kuzat. Prompt panel va takroriy runs yordamida citation rate, accuracy, crawler adoption, referral hamda indexability'ni o‘lcha. Site-wide DNS o‘zgarishini sahifa darajasidagi test bilan aralashtirma. Kam sample yoki confounder bo‘lsa natijani qat’iy sababiy isbot deb ko‘rsatma.

90 kunlik monitoring reja sifatida qo‘llanishi mumkin: 1–15 kun foundation/baseline; 16–30 Markdown pilot; 31–60 Knowledge Hub/dataset expansion; 61–90 benchmark review. Bu implementation'ni 90 kun kutish talabi emas: barcha mavjud imkoniyatlarni hozirgi build ichiga qo‘sh, o‘lchov esa deploy'dan keyin davom etadi.

## 14. Definition of Done / acceptance criteria

| ID | Test va qabul sharti |
|---|---|
| AC-01 | Existing main site, CMS, navigation va publishing flow regression tests'dan o‘tadi |
| AC-02 | UZ/EN/RU published article pages server-rendered HTML, correct canonical/hreflang va schema bilan ishlaydi |
| AC-03 | Sitemap/News Sitemap/robots valid, public pages indexable; drafts va private content public emas |
| AC-04 | SEO/GEO score har til bo‘yicha hisoblanadi; <9 yoki critical blocker publish'ni to‘xtatadi |
| AC-05 | Entity CRUD, source provenance, relationships va localized public profiles end-to-end ishlaydi |
| AC-06 | Dataset import, validation, versioning, HTML/CSV/JSON export va source links ishlaydi |
| AC-07 | Same URL HTML va Markdown qaytaradi; fact parity, content-type, Vary va cache tests pass |
| AC-08 | Public API documented, versioned, read-only, pagination/filter/error/security tests pass |
| AC-09 | Knowledge Hub search/navigation/locale/dataset links ishlaydi; duplicate handling va host routing tekshiriladi |
| AC-10 | GEO Analytics real events yoki honest empty state bilan ishlaydi; demo qiymat real sifatida berilmaydi |
| AC-11 | Benchmark run import/record, citation accuracy review, platform/language filters va export ishlaydi |
| AC-12 | Admin permissions, input validation, no secret leakage, no draft exposure, rate limits va rollback tekshiriladi |
| AC-13 | Publication/update/correction event barcha public representations'ga to‘g‘ri tarqaladi |
| AC-14 | Existing tests + yangi unit/integration/E2E tests bajariladi; har bir muvaffaqiyatsiz test ochiq ko‘rsatiladi |
| AC-15 | DNS/Cloudflare/analytics credential yetishmasa, local/staging functionality test qilinadi va production blocker aniq belgilanadi; live integration deb belgilanmaydi |

## 15. Claude yakuniy hisobot formati

Implementation yakunida quyidagilarni ber:

- Executive summary: nima o‘zgardi va qaysi mavjud funksiyalar saqlandi.
- GEO-01–GEO-08 bo‘yicha status (`Implemented`, `Partial`, `Blocked`, `Not started`), real file paths, test evidence va qolgan ish.
- O‘zgargan fayllar, database migrations, routes, API endpoints, environment variables (secret values yo‘q).
- Test natijalari: executed/passed/failed/skipped; test ishlatilmagan bo‘lsa aniq ayt.
- DNS/Cloudflare/hosting uchun aniq manual deployment instructions: record type, name, real target (aniq bo‘lmasa placeholder ekanini belgilash), HTTPS verification va rollback.
- SEO/GEO rubric, sample QA output (fixture bo‘lsa demo deb belgila), benchmark methodology.
- Risks, limitations, blockers, yangi assumption va owner qarorini talab qiladigan masalalar.
- Modulni 10 ballik ichki readiness rubric bilan bahola: functionality 3, data integrity 2, technical SEO/GEO 2, security 1, tests 1, deployment readiness 1. Faqat dalil bilan ball ber; external citation uplift hali o‘lchanmagan bo‘lsa N/A.

**Asosiy talab:** bu qo‘shimcha topshiriqni mavjud Puls build ichida bajar. Yangi mahsulot, yangi dizayn yoki parallel CMS yaratma. SEO/GEO visibility uchun foydali kontent, ishonchli dalil, texnik ochiqlik va real o‘lchov ustuvor. AI platformalar tomonidan citation, indexing yoki traffic kafolatlanmaydi.

## 16. Rasmiy texnik reference va tadqiqotlar

Implementatsiyadan oldin amaldagi hujjatlar, crawler nomlari, feature eligibility va API imkoniyatlarini tekshir. Quyidagilar boshlang‘ich reference:

- Google Search — [AI features and your website](https://developers.google.com/search/docs/appearance/ai-features), [Spam policies](https://developers.google.com/search/docs/essentials/spam-policies), [Article structured data](https://developers.google.com/search/docs/appearance/structured-data/article), [Localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions), [News sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap).
- OpenAI — [Web crawlers](https://developers.openai.com/api/docs/bots).
- Anthropic — [Crawler controls](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler).
- Perplexity — [Crawler documentation](https://docs.perplexity.ai/docs/resources/perplexity-crawlers).
- Cloudflare — [Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/).
- IndexNow — [Protocol and documentation](https://www.indexnow.org/).
- Schema.org — [NewsArticle](https://schema.org/NewsArticle), [Dataset](https://schema.org/Dataset), [Organization](https://schema.org/Organization), [Person](https://schema.org/Person).
- HTTP — [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html).
- GEO research — [Aggarwal et al., GEO: Generative Engine Optimization, KDD 2024](https://arxiv.org/abs/2311.09735). Eksperimental visibility natijalarini Puls uchun trafik prognozi sifatida ishlatma.

---
**End of addendum.**
