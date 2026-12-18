# Pulsnotes.uz nashr API’si — Hamdam uchun topshirish hujjati (v1.0)

Bu API Hamdamga (ChatGPT agenti) haqiqiy suratni yuklash, UZ/RU/EN maqolani **bitta material** sifatida qoralamaga saqlash
va nashr huquqi bilan **uchala tilni birga** e’lon qilish imkonini beradi. API mavjud CMS (Payload) ustidagi ixcham qatlam:
alohida CMS yoki maqolalar bazasi yo‘q, sayt dizayni va mavjud URL’lar o‘zgarmaydi.

- OpenAPI: [`openapi.json`](openapi.json) (GPT Actions’ga to‘g‘ridan-to‘g‘ri import qilinadi)
- Namunaviy maqola: [`examples/escrow-article.json`](examples/escrow-article.json)
- Migratsiya va qaytarish: [`MIGRATION_ROLLBACK.md`](MIGRATION_ROLLBACK.md)
- Sinov ssenariylari va natijalari: [`TEST_RESULTS.md`](TEST_RESULTS.md)

> Bu hujjatda haqiqiy kalit yo‘q va bo‘lmasligi kerak. Misollarda kalit `$PULS_API_KEY` muhit o‘zgaruvchisidan olinadi.

## 1. Muhitlar va baza URL

| Muhit | Baza URL | Kalit prefiksi | Holat |
|---|---|---|---|
| Sinov (test) | **hali yo‘q** — quyidagi “Sinov muhiti uchun kerak” | `puls_test_…` | Lokal sinov muhitida tekshirildi |
| Asosiy (live) | `https://pulsnotes.uz` | `puls_live_…` | Deploy Abdullaning alohida ruxsatidan keyin |

Server faqat o‘z muhitining kalitini qabul qiladi (`EDITORIAL_API_ENV`): test kaliti asosiy saytda, live kaliti sinov serverida ishlamaydi.

**Sinov muhiti uchun kerak** (hozir yo‘q): alohida baza bilan ishlaydigan nusxa, masalan `https://staging.pulsnotes.uz`
(DNS A yozuvi + o‘sha serverda `pulsmedia-staging` loyihasi, alohida PostgreSQL va media volume, `EDITORIAL_API_ENV=test`,
robots `Disallow: /`). Bu — serverga deploy, shuning uchun Abdullaning ruxsati bilan qilinadi.

Barcha yo‘llar **oxirida `/` bilan** (sayt `trailingSlash` rejimida; `/`siz so‘rov 308 bilan yo‘naltiriladi).

## 2. Endpointlar

| Metod va yo‘l | Ruxsat (scope) | Vazifa |
|---|---|---|
| `GET /api/editorial/v1/` | istalgan yaroqli kalit | Kalitni tekshirish: servis hisobi, muhit, ruxsatlar, muddati |
| `POST /api/editorial/v1/media/` | `media:write` | Haqiqiy surat yuklash → `media_id`, URL, format, o‘lcham |
| `GET /api/editorial/v1/media/{id}/` | `media:write` yoki `articles:read` | Surat yozuvini ko‘rish |
| `POST /api/editorial/v1/articles/` | `articles:draft:write` | UZ/RU/EN bog‘langan **qoralama** (hech qachon nashr qilmaydi) |
| `GET /api/editorial/v1/articles/{id}/[?check_pages=1]` | `articles:read` | Holat, maydonlar, til holati, nashr tekshiruvi, SEO/GEO bahosi, URL’lar |
| `PATCH /api/editorial/v1/articles/{id}/` | `articles:draft:write` | Faqat hali nashr qilinmagan qoralamani yangilash |
| `POST /api/editorial/v1/articles/{id}/publish/` | `articles:publish` | Tekshiruvlar + uch tilni birga e’lon qilish |

O‘chirish va e’lon qilingan materialni tahrirlash API’da **yo‘q** (`DELETE` → 405, e’lon qilinganini `PATCH` → 403).
Hamdam faqat o‘zi yaratgan materiallarni ko‘radi va o‘zgartiradi (boshqasi → 404).

## 3. Ruxsatlar va kalitlar

| Scope | Nima beradi |
|---|---|
| `media:write` | Surat yuklash |
| `articles:read` | O‘z materiallarini o‘qish |
| `articles:draft:write` | Qoralama yaratish va yangilash |
| `articles:publish` | Tayyor qoralamani e’lon qilish |

Tavsiya: Hamdamga **ikki kalit**:
1. `hamdam-draft` — `media:write, articles:read, articles:draft:write` (kundalik ish; nashr qila olmaydi).
2. `hamdam-publish` — `articles:read, articles:publish` (faqat e’lon; qoralamani o‘zgartira olmaydi, e’lon qilinganini
   tahrirlay yoki o‘chira olmaydi, admin huquqi yo‘q).

Ikkalasi ham bitta servis hisobiga (`hamdam@service.pulsnotes.uz`) bog‘lanadi. Servis hisobi CMS’ga parol bilan kira olmaydi.
Nashr qilinganda CMS audit jurnalida “Nashr qilindi — Hamdam” yoziladi.

## 4. Ish oqimi

1. `POST /media/` — surat (multipart yoki GPT Actions uchun JSON). Javobdagi `media_id` ni saqlang.
2. `POST /articles/` — `cover_media_id` bilan uch tilli qoralama. Javobda `id`, `translations.{til}.status`
   (`ready` / `draft`), `missing_fields`, `publish_check`, `readiness` (SEO/GEO bahosi va vazifalar) va `cms_edit_url`.
3. Kerak bo‘lsa `PATCH /articles/{id}/` — `publish_check.ready = true` va har tilda SEO ≥ 9, GEO ≥ 9 bo‘lguncha.
4. `POST /articles/{id}/publish/` (nashr kaliti bilan):
   - **200** `status: "published"` — bazada e’lon qilindi va uchala sahifa 200 bilan ochilishi tekshirildi; `published_at`, `urls.{uz,ru,en}`.
   - **202** `status: "publishing"` — bazada e’lon qilindi, sahifa hali javob bermadi: `status_url` ni 30 s dan keyin `GET` qiling
     (`pages.{til}.ok`). Sahifalar tayyor bo‘lmaguncha “published” deyilmaydi.
   - **422** — hech narsa e’lon qilinmadi; `errors[]` da til va maydon.
5. Nashr vaqtini CMS o‘zi qo‘yadi (`published_at`); API orqali berib bo‘lmaydi.

### Nashr shartlari (API tekshiradi)

- Uch til ham to‘liq: `title, lead, key_points (≥2), body_markdown, slug, seo_title, meta_description, og_title, og_description, keywords`.
- `seo_title` — har tilda **60 belgigacha** yozing. Sayt `<title>` ni 60 belgiga sig‘diradi: sig‘masa “ | puls.” tushiriladi,
  baribir uzun bo‘lsa so‘z chegarasida “…” bilan qisqartiriladi (Bing “Title too long” beradi).
- Umumiy: `category`, `format`, mavjud CMS muallifi (`author_id`), kamida bitta teg (mavjud mavzu slugi),
  kamida bitta `kind: "primary"` manba (nom + http(s) URL; sana ma’lum bo‘lsa).
- Muqova: haqiqiy surat (`image_kind: event_photo | archive_photo`), `source_url`, `credit`, UZ/RU/EN `alt` va `caption`,
  kelib chiqish yozuvi (`provenance.checked_by`, `checked_at`, `usage_basis`). AI illustratsiya yoki manbasiz surat o‘tmaydi.
- So‘ng CMS’ning o‘z qoidalari: uch til qoidasi, slug to‘qnashuvi va **SEO/GEO Quality Gate** (har tilda ≥ 9).
  Bitta til o‘tmasa, hech bir til ochiq chiqmaydi.

API surat haqiqiyligini yoki faktlarni o‘zi isbotlay olmaydi: kelib chiqish tekshiruvi va birlamchi manba — tahririyat
vazifasi; API faqat maydonlar to‘liqligini tekshiradi va kim, qachon, qaysi asosda tekshirganini qayd etadi.

## 5. `curl` misollari (kalitsiz)

```bash
export PULS_API=https://pulsnotes.uz/api/editorial/v1      # sinov serveri tayyor bo‘lganda — uning manzili
export PULS_API_KEY="$(cat ~/.config/puls/hamdam-draft.key)"  # kalit fayldan; chatga yoki skriptga yozilmaydi

# Kalitni tekshirish
curl -sS "$PULS_API/" -H "Authorization: Bearer $PULS_API_KEY"

# 1) Surat (multipart)
curl -sS "$PULS_API/media/" \
  -H "Authorization: Bearer $PULS_API_KEY" \
  -H "Idempotency-Key: $(uuidgen)" \
  -F file=@photo.jpg \
  --form-string source_url=https://cbu.uz/uz/press_center/photo/123/ \
  --form-string "credit=Markaziy bank matbuot xizmati" \
  --form-string image_kind=event_photo \
  --form-string "alt_uz=Markaziy bank binosi, Toshkent" \
  --form-string "alt_ru=Здание Центрального банка, Ташкент" \
  --form-string "alt_en=The Central Bank building, Tashkent" \
  --form-string "caption_uz=Markaziy bank binosi, Toshkent. Foto: Markaziy bank." \
  --form-string "caption_ru=Здание Центрального банка, Ташкент. Фото: Центральный банк." \
  --form-string "caption_en=The Central Bank building, Tashkent. Photo: Central Bank." \
  --form-string rights=press \
  --form-string "provenance_checked_by=Puls tahririyati" \
  --form-string provenance_checked_at=2026-12-17 \
  --form-string "provenance_usage_basis=Markaziy bank matbuot materiali, foydalanish kelishuvi"

# 2) Qoralama (namuna: examples/escrow-article.json; cover_media_id ni almashtiring)
curl -sS "$PULS_API/articles/" \
  -H "Authorization: Bearer $PULS_API_KEY" \
  -H "Idempotency-Key: $(uuidgen)" \
  -H "Content-Type: application/json" \
  --data-binary @escrow-article.json

# 3) Holat va tuzatish
curl -sS "$PULS_API/articles/123/" -H "Authorization: Bearer $PULS_API_KEY"
curl -sS -X PATCH "$PULS_API/articles/123/" \
  -H "Authorization: Bearer $PULS_API_KEY" -H "Content-Type: application/json" \
  -d '{"translations":{"ru":{"seo_title":"Как работает эскроу-счёт"}}}'

# 4) Nashr (alohida nashr kaliti bilan)
curl -sS -X POST "$PULS_API/articles/123/publish/" \
  -H "Authorization: Bearer $PULS_PUBLISH_KEY" \
  -H "Idempotency-Key: $(uuidgen)"

# 5) Sahifalarni tekshirish (202 bo‘lsa)
curl -sS "$PULS_API/articles/123/?check_pages=1" -H "Authorization: Bearer $PULS_API_KEY"
```

**GPT Actions’dan surat**: ChatGPT Actions multipart yubora olmaydi. U holda `POST /media/` ga `application/json`:
`{"openaiFileIdRefs":[{"name":"photo.jpg","id":"file-…","mime_type":"image/jpeg","download_link":"https://files.oaiusercontent.com/…"}],
"source_url":"…","credit":"…","image_kind":"event_photo","alt":{"uz":"…","ru":"…","en":"…"},"caption":{…},"rights":"press",
"provenance":{"checked_by":"…","checked_at":"2026-12-17","usage_basis":"…"}}`. Server faylni faqat ruxsat etilgan hostdan
(`EDITORIAL_API_FILE_FETCH_HOSTS`, standart `files.oaiusercontent.com`) https orqali oladi.

## 6. Namunaviy payload

To‘liq namuna: [`examples/escrow-article.json`](examples/escrow-article.json). Qisqacha tuzilma:

```json
{
  "category": "banks",
  "format": "news",
  "author_id": "puls-tahririyati",
  "tags": ["kredit-va-ipoteka"],
  "organizations": ["markaziy-bank"],
  "event_date": "2026-12-16",
  "geo_coverage": "uzbekistan",
  "cover_media_id": 123,
  "sources": [{ "url": "https://cbu.uz/…", "name": "Markaziy bank", "published_at": "2026-12-16", "kind": "primary" }],
  "facts": [{ "claim": { "uz": "…", "ru": "…", "en": "…" }, "value": 14, "unit": "%", "period": "2026-12", "source_url": "https://cbu.uz/…", "verified": true }],
  "translations": {
    "uz": { "title": "…", "lead": "…", "key_points": ["…", "…"], "body_markdown": "## …\n\n…", "slug": "…",
            "seo_title": "…", "meta_description": "…", "og_title": "…", "og_description": "…", "keywords": ["…"], "intent": "…" },
    "ru": { "…": "…" },
    "en": { "…": "…" }
  }
}
```

Tahririyat qoidalari (Puls): yangiliklar muallifi `puls-tahririyati`; manba alohida “Asl e’lon” havolasi emas, matn ichidagi
ibora ustida havola; `caption` = surat nima ko‘rsatadi + “Foto: muallif / manba, litsenziya”; lead’da Markdown havola
ishlatmang; raqamlar uch tilda bir xil yozilsin (EN’da “252 thousand”, “956 262.50” — vergulsiz), aks holda GEO bahosi tushadi.

## 7. Xatolar

Format: `{"error":{"code","message","request_id","errors":[{"field","locale","code","message"}],"details"}}`.
`request_id` javob sarlavhasida ham (`X-Request-Id`). Javobda kalit, ichki xato yoki SQL hech qachon chiqmaydi.

| HTTP | `code` | Qachon |
|---|---|---|
| 400 | `idempotency_key_required`, `invalid_json` | POST’da `Idempotency-Key` yo‘q / noto‘g‘ri; JSON buzilgan |
| 401 | `unauthorized`, `invalid_api_key`, `api_key_revoked`, `api_key_expired` | Kalit yo‘q, yaroqsiz (yoki boshqa muhit), bekor qilingan, muddati o‘tgan |
| 403 | `insufficient_scope`, `article_not_editable`, `https_required`, `forbidden` | Ruxsat yetmaydi; e’lon qilinganini tahrirlash; HTTP; servis hisobi emas |
| 404 | `not_found` | Material topilmadi yoki boshqa hisobniki |
| 405 | `method_not_allowed` | Masalan `DELETE` |
| 409 | `slug_conflict`, `idempotency_key_reused`, `idempotency_in_progress`, `already_published` | Slug band; kalit boshqa mazmun bilan; parallel so‘rov; qayta nashr |
| 413 | `payload_too_large` | Fayl yoki tana chegaradan katta (fayl 15 MB, 50 Mpx) |
| 415 | `unsupported_media_type` | Content-Type noto‘g‘ri |
| 422 | `validation_failed`, `publish_requirements_not_met`, `publish_gate_failed` | Maydon xatosi (til + maydon); nashr shartlari; CMS SEO/GEO gate |
| 429 | `rate_limited` | Kalit uchun daqiqasiga 60 so‘rov; ketma-ket noto‘g‘ri kalitlar (IP bo‘yicha 20/daq) — `Retry-After` |
| 500 | `internal` | Kutilmagan xato: `request_id` ni yuboring |

**Idempotentlik**: har yangi POST uchun yangi `Idempotency-Key` (UUID). Tarmoq uzilsa — **o‘sha kalit va o‘sha tana** bilan
qayta yuboring: avvalgi javob qaytadi (`Idempotent-Replayed: true`), dublikat yaratilmaydi. O‘sha kalit bilan boshqa mazmun → 409.
Faqat muvaffaqiyatli (2xx) javoblar 24 soat saqlanadi: 4xx dan keyin tuzatib, o‘sha kalit bilan qayta yuborish mumkin.

## 8. Kalitni xavfsiz ulash

- Kalitni Abdulla (yoki admin) serverda CLI bilan yaratadi; kalit **faqat faylga** (chmod 600) yoziladi, ekranga chiqmaydi.
- **ChatGPT GPT Actions**: GPT → Configure → Actions → Schema: `openapi.json` (server URL’ni sinov yoki asosiy saytga moslang) →
  Authentication: **API Key**, Auth Type: **Bearer** → kalitni shu maydonga qo‘ying. Kalit GPT ko‘rsatmalariga, chatga,
  bilimlar fayllariga yoki promptga yozilmaydi. Nashr kaliti uchun alohida Action (yoki alohida GPT) tavsiya etiladi.
- **Agent terminali / skript**: kalit muhit o‘zgaruvchisida (`PULS_API_KEY`) yoki maxfiy omborda; logga chiqarilmaydi.
- **Almashtirish**: `rotate` yangi kalit yaratadi, eskisi `grace_hours` (standart 24) dan keyin tugaydi.
  **Bekor qilish**: CMS → Tizim → API kalitlari → “Bekor qilingan” yoki CLI `revoke` (darhol, qaytarib bo‘lmaydi).
- Kalit muddati standart 90 kun. Sinov va asosiy muhit kalitlari alohida.
- Kalit sizib chiqdi deb gumon bo‘lsa — darhol `revoke`, keyin yangi kalit.

## 9. Admin uchun: servis hisobi va kalitlar

```bash
# Lokal
pnpm -s api-keys account name=hamdam display=Hamdam
pnpm -s api-keys create account=hamdam name=hamdam-draft env=test scopes=media:write,articles:read,articles:draft:write days=90 out=/xavfsiz/joy/hamdam-draft.key
pnpm -s api-keys create account=hamdam name=hamdam-publish env=test scopes=articles:read,articles:publish days=90 out=/xavfsiz/joy/hamdam-publish.key
pnpm -s api-keys list
pnpm -s api-keys rotate id=<kalitID> out=/xavfsiz/joy/yangi.key grace_hours=24
pnpm -s api-keys revoke id=<kalitID>

# Production / staging konteynerida (fayl konteyner ichida yoziladi; keyin docker cp bilan oling va konteynerdan o‘chiring)
docker compose -f docker-compose.traefik.yml exec -T app node editorial-api-keys.mjs create account=hamdam name=hamdam-draft env=live scopes=media:write,articles:read,articles:draft:write out=/tmp/hamdam-draft.key
```

So‘rovlar jurnali: CMS → Tizim → **API jurnali** (kalit, servis hisobi, amal, vaqt, material, HTTP holat, natija kodi, so‘rov ID).
Nashr va tasdiqlar odatdagi **Audit jurnali**da ham.

## 10. Sozlamalar (env)

| O‘zgaruvchi | Standart | Ma’nosi |
|---|---|---|
| `EDITORIAL_API_ENV` | production’da `live`, aks holda `test` | Server qabul qiladigan kalit muhiti. Staging’da `test` |
| `EDITORIAL_API_ENABLED` | `1` | `0` — API o‘chiq (404) |
| `EDITORIAL_API_REQUIRE_HTTPS` | production’da `1` | `X-Forwarded-Proto: http` so‘rovlar rad etiladi |
| `EDITORIAL_API_MAX_UPLOAD_BYTES` | `15728640` | Fayl hajmi chegarasi |
| `EDITORIAL_API_MAX_PIXELS` | `50000000` | Piksel chegarasi |
| `EDITORIAL_API_MIN_WIDTH` / `_MIN_HEIGHT` | `800` / `450` | Eng kichik o‘lcham |
| `EDITORIAL_API_RATE_LIMIT` | `60` | Kalit uchun daqiqasiga so‘rov |
| `EDITORIAL_API_AUTH_FAIL_LIMIT` | `20` | IP uchun daqiqasiga noto‘g‘ri kalit urinishlari |
| `EDITORIAL_API_FILE_FETCH_HOSTS` | `files.oaiusercontent.com` | JSON yuklashda fayl olinadigan hostlar |
| `EDITORIAL_API_SELF_ORIGIN` | `http://127.0.0.1:$PORT` | Sahifa tekshiruvi uchun ichki manzil (faqat ichki!) |
| `EDITORIAL_API_VERIFY_PAGES` | `1` | `0` — nashrdan keyin sahifalar tekshirilmaydi |
| `EDITORIAL_API_IDEMPOTENCY_TTL_HOURS` | `24` | Idempotentlik yozuvlari muddati |
