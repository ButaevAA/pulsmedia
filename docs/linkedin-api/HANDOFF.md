# puls. → LinkedIn — Hamdam uchun topshirish hujjati (v1.0)

Hamdam (ChatGPT agenti) e’lon qilingan puls. maqolasini LinkedIn’ga post qiladi. Buning uchun saytda hech narsa
o‘zgarmaydi: Hamdam LinkedIn API’ni to‘g‘ridan-to‘g‘ri, Mac’dagi kichik vosita orqali ishlatadi.

- Vosita: [`tools/linkedin/puls_linkedin.py`](../../tools/linkedin/puls_linkedin.py) — faqat Python 3 standart kutubxonasi
  (macOS’dagi `/usr/bin/python3` yetarli, `pip` kerak emas; Python 3.9 va 3.13 da sinovdan o‘tgan).
- Testlar: [`tools/linkedin/test_puls_linkedin.py`](../../tools/linkedin/test_puls_linkedin.py) — soxta LinkedIn serveri bilan,
  haqiqiy LinkedIn’ga hech narsa yubormaydi.

> Bu hujjatda va repoda haqiqiy kalit yo‘q va bo‘lmasligi kerak.

## 1. Nima mumkin va qanday chegaralar bor

| | Shaxsiy profil (Abdulla) | Kompaniya sahifasi (puls.) |
|---|---|---|
| LinkedIn mahsuloti | **Share on LinkedIn** + **Sign In with LinkedIn using OpenID Connect** (o‘zi ulanadi, ariza kerak emas) | **Community Management API** — alohida ariza, LinkedIn ko‘rib chiqadi |
| Ruxsat (scope) | `openid profile w_member_social` | qo‘shimcha `w_organization_social` |
| Muallif | `urn:li:person:…` (avtomatik aniqlanadi) | `urn:li:organization:<id>` (`--as-org`) |
| Holat | Kalitlar kelishi bilan ishlaydi | Ariza tasdiqlangach `auth --org` |

- **Token 60 kun** amal qiladi. Oddiy ilovalarga LinkedIn refresh token bermaydi: 60 kunda bir marta Abdulla `auth` ni
  qayta bajaradi (1 daqiqa). `status` 7 kun qolganda ogohlantiradi.
- Limit: bir a’zo uchun kuniga ~150 so‘rov (LinkedIn chegarasi).
- API: `POST https://api.linkedin.com/rest/posts`, sarlavhalar `LinkedIn-Version: 202611`, `X-Restli-Protocol-Version: 2.0.0`.
  Har versiya kamida 12 oy ishlaydi; eskirsa `LINKEDIN_VERSION=YYYYMM` bilan yangisi beriladi (kod o‘zgarmaydi).
- LinkedIn Posts API havolani o‘zi “skanerlamaydi”: sarlavha, tavsif va muqovani vosita maqola sahifasining `og:` teglaridan oladi
  va muqovani LinkedIn’ga yuklaydi. puls. muqovalari WebP — LinkedIn faqat JPG/PNG/GIF qabul qiladi, shuning uchun vosita
  Mac’dagi `sips` bilan JPG’ga o‘giradi (o‘girib bo‘lmasa post muqovasiz ketadi va javobda `warning` bo‘ladi).

## 2. Abdulla bir marta qiladigan ishlar (kalitlar)

1. <https://www.linkedin.com/developers/apps> → **Create app**.
   - App name: `puls. Hamdam` (istalgan), LinkedIn Page: puls. sahifasi (ilova yaratish uchun LinkedIn biror sahifani
     bog‘lashni talab qiladi; sahifa admini tasdiqlaydi — **Settings → Verify**), logo: `puls.`.
2. **Products** bo‘limida qo‘shing: **Share on LinkedIn** va **Sign In with LinkedIn using OpenID Connect**.
   (Kompaniya sahifasiga post kerak bo‘lsa, keyinroq **Community Management API** ga alohida ariza.)
3. **Auth** bo‘limi → **Authorized redirect URLs for your app** → qo‘shing: `http://localhost:8765/callback`
4. Shu sahifadan **Client ID** va **Client Secret** ni oling. Ularni chatga to‘liq yozmasdan, Mac’dagi faylga qo‘yish yaxshiroq:
   `~/.config/puls/linkedin-client-secret.txt` (faqat secret, bitta qator).

## 3. Mac’da sozlash (bir marta)

```bash
cd /Users/brb-tech/Pulse/hamdam-linkedin
python3 puls_linkedin.py setup --client-id <CLIENT_ID> --client-secret-file ~/.config/puls/linkedin-client-secret.txt
python3 puls_linkedin.py auth          # brauzer ochiladi → Abdulla "Allow" bosadi → token saqlanadi
python3 puls_linkedin.py status --check
```

Brauzer avtomatik ochilmasa yoki agent lokal portni ocha olmasa: `auth --manual` → chiqqan URL’ni oching → “Allow” →
brauzer `http://localhost:8765/callback?code=…` ga o‘tadi (sahifa ochilmasa ham mayli) → manzil satridagi to‘liq URL bilan:
`python3 puls_linkedin.py auth --callback-url '<URL>'`.

Fayllar (`~/.config/puls/linkedin/`, papka 700, fayllar 600):

| Fayl | Ichida |
|---|---|
| `app.json` | Client ID, Client Secret, redirect URI |
| `token.json` | access token, muddati, muallif URN, ism |
| `posts.jsonl` | yuborilgan / o‘chirilgan postlar jurnali (vaqt Asia/Samarkand) |

Muhit o‘zgaruvchilari (ixtiyoriy): `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI`,
`LINKEDIN_VERSION`, `PULS_LINKEDIN_DIR`.

## 4. Post qilish

**Standart rejim — faqat ko‘rib chiqish.** `--confirm` bo‘lmasa vosita LinkedIn’ga hech narsa yubormaydi, faqat yuboriladigan
so‘rovni ko‘rsatadi. Bu rejim kalitsiz ham ishlaydi — Hamdam postni hozirdan tayyorlab, Abdullaga ko‘rsata oladi.

```bash
# 1) Ko'rib chiqish (hech narsa yuborilmaydi)
python3 puls_linkedin.py post \
  --article-url https://pulsnotes.uz/uz/banklar/markaziy-bank-asosiy-stavka-taqvimi-2027/ \
  --text-file post.txt --label puls-<maqola_id>

# 2) Abdulla "ha" degandan keyin — xuddi shu buyruq + --confirm
python3 puls_linkedin.py post --article-url <...> --text-file post.txt --label puls-<maqola_id> --confirm
```

Javob (JSON): `sent: true`, `post_urn` (`urn:li:share:…`), `post_url` (`https://www.linkedin.com/feed/update/…/`).
`sent: true` faqat LinkedIn **201** qaytarib, post ID bergandan keyin chiqadi.

| Variant | Qanday |
|---|---|
| Havola kartasi (tavsiya) | `--article-url <puls URL>` — sarlavha/tavsif/muqova sahifadan. Ustidan yozish: `--title`, `--description`, `--thumbnail`, `--no-thumbnail` |
| Faqat matn | faqat `--text` / `--text-file` |
| Surat post | `--image <fayl yoki https URL> --alt "<alt matn>"` (havola kartasi o‘rniga; havolani matnga yozing) |
| Ko‘rinish | `--visibility PUBLIC` (standart) yoki `CONNECTIONS` |
| Kompaniya sahifasi | `--as-org urn:li:organization:<id>` (Community Management API + `auth --org` dan keyin) |

Matn: oddiy matn yozing. Vosita LinkedIn “little text” formatiga o‘tkazadi: `( ) [ ] * _ ~ < > { } | @ \` qochiriladi
(aks holda LinkedIn matnni kesib qo‘yadi), `#so‘z` → hashtag. Hashtagda apostrof (`‘`) ishlatmang: `#Ozbekiston`,
`#MarkaziyBank`. Chegara — 3000 belgi.

Takror himoyasi: bir havola bir muallifdan ikkinchi marta yuborilmaydi (kod 6). Ataylab qayta — `--allow-duplicate`.

Xato post: `python3 puls_linkedin.py delete urn:li:share:<id> --confirm` (o‘zingizniki bo‘lsa). `log` — oxirgi 20 yozuv.

## 5. Hamdam uchun qoidalar

1. **Har bir post faqat Abdullaning aniq “ha”sidan keyin** `--confirm` bilan yuboriladi. Avval ko‘rib chiqish natijasini
   (matn, havola, muqova) unga ko‘rsating. Ruxsat bitta post uchun; keyingisi uchun yana so‘rang.
2. Faqat **e’lon qilingan** puls. maqolasini ulashing (sahifa 200 ochilishi kerak; draft yoki CMS havolasi yo‘q).
3. Bitta maqola — bitta post, bitta tilda (qaysi til — Abdulla aytadi). Bir maqolani uch tilda ketma-ket post qilmang.
4. Postlar orasida kamida bir necha daqiqa; kuniga ko‘p post qilmang (LinkedIn’da spam deb baholanadi).
5. Raqam va faktlar maqoladagi bilan bir xil bo‘lsin. Shartli/test qiymatlar, soxta obunachi yoki ko‘rish raqamlari yo‘q.
6. LinkedIn xato qaytarsa, “post qilindi” demang: xatoni Abdullaga aytib, to‘xtang. Javobda `sent: true` va `post_url`
   bo‘lgandagina post bor.
7. 401 / token eskirdi → Abdulladan `auth` ni qayta bajarishni so‘rang. Kalit va tokenni chatga yozmang.
8. `post_url` ni Abdullaga qaytaring; kerak bo‘lsa maqola ID bilan `--label puls-<id>`.

## 6. Xatolar

| Kod | Ma’nosi | Nima qilish |
|---|---|---|
| 0 | OK (yoki ko‘rib chiqish) | — |
| 2 | Kalit/token yo‘q | `setup`, keyin `auth` |
| 3 | Token muddati tugagan | Abdulla `auth` |
| 4 | Tarmoq xatosi | Keyinroq qayta |
| 5 | LinkedIn xato qaytardi (401/403/426/429/…) | `error` matnidagi maslahat |
| 6 | Takroriy havola | Kerak bo‘lsa `--allow-duplicate` |

- **401** — token bekor/eskirgan → `auth`. **403** — ruxsat yetarli emas (shaxsiy: `w_member_social`; sahifa: `w_organization_social`).
- **426 / version** — `LINKEDIN_VERSION` ni yangi oyga (masalan `202705`) o‘rnating.
- **429** — LinkedIn limiti, keyinroq.

## 7. Xavfsizlik va bekor qilish

- Client Secret va token faqat Abdullaning Mac’ida (`~/.config/puls/linkedin/`, 600). Repoda, chatda, hujjatda yo‘q.
- Hamdamning ruxsatini darhol bekor qilish: LinkedIn → **Settings → Data privacy → Permitted services** → ilovani olib tashlang,
  yoki Developer Portal’da Client Secret’ni yangilang. Keyin `token.json` ni o‘chiring.
- Vosita faqat `api.linkedin.com`, `www.linkedin.com` (OAuth), LinkedIn yuklash manzili va siz bergan https sahifa/surat
  manzillariga murojaat qiladi.

## 8. Sinov natijalari (2026-12-19)

- `python3 -m unittest -v tools/linkedin/test_puls_linkedin.py` — **17/17 OK** (Python 3.13 va 3.9): little text qochirish va
  hashtag, setup fayllari 600, OAuth `state` tekshiruvi, lokal callback server, `--manual`, ko‘rib chiqish rejimi LinkedIn’ga
  hech qanday so‘rov yubormasligi, havola kartasi + muqova yuklash, surat post, o‘chirish, takror himoyasi, muddati o‘tgan va
  bekor qilingan token, kompaniya ruxsati yo‘qligi, 3000 belgi, faqat https, noto‘g‘ri versiya, WebP o‘girilmasa muqovasiz post.
- pulsnotes.uz’dagi haqiqiy maqola bilan ko‘rib chiqish rejimi: sarlavha, tavsif, muqova `og:` dan to‘g‘ri olindi, WebP → JPG o‘girildi.
- **Haqiqiy LinkedIn’da hali sinovdan o‘tmagan** — kalitlar yo‘q. Kalitlar kelgach: `auth` → `status --check` (faqat o‘qish).
  Birinchi haqiqiy post Abdullaning alohida ruxsati bilan.

Manbalar: [Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api),
[Images API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/images-api),
[Little text format](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/little-text-format),
[Share on LinkedIn](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin),
[Versioning](https://learn.microsoft.com/en-us/linkedin/marketing/versioning).
