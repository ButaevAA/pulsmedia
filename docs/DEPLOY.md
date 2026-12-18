# puls. — production’ga chiqarish (deploy)

Bu hujjat saytni (Next.js 16 + Payload 3 CMS + PostgreSQL) bitta Ubuntu VPS’da Docker orqali
ishga tushirish, yangilash, zaxiralash va orqaga qaytarish tartibini tushuntiradi.

> **pulsnotes.uz hozirgi serveri umumiy** (80/443 ni Traefik egallagan, boshqa loyihalar ham bor).
> U yerda `docker-compose.prod.yml` (Caddy) **ishlatilmaydi** — 10-bo‘limdagi
> `docker-compose.traefik.yml` tartibiga amal qiling. 1–9-bo‘limlar alohida bo‘sh VPS uchun.

Qisqacha arxitektura (`docker-compose.prod.yml`):

| Xizmat  | Image                | Vazifasi |
|---------|----------------------|----------|
| `caddy` | `caddy:2-alpine`     | 80/443 portlar, avtomatik HTTPS (Let’s Encrypt), `www` → apex 301, gzip/zstd siqish, xavfsizlik sarlavhalari, `/_next/static` uchun `immutable` kesh |
| `app`   | shu repo `Dockerfile` | Sayt + `/admin` CMS. Ishga tushganda avval migratsiyalar (`migrate.mjs`), keyin server. root emas (uid 1001). `HEALTHCHECK` → `/healthz/` |
| `db`    | `postgres:16-alpine` | Baza. Port tashqariga ochilmaydi |

Ma’lumotlar Docker named volume’larda: `pgdata` (baza), `media` (yuklangan rasmlar),
`caddy_data` (HTTPS sertifikatlari). Konteynerni o‘chirish ma’lumotni o‘chirmaydi;
`docker compose down -v` esa **o‘chiradi** — hech qachon `-v` bilan ishlatmang.

## 1. Talablar

- Ubuntu 22.04/24.04 VPS, kamida 2 GB RAM (image build’i uchun; 1 GB bo‘lsa swap qo‘shing), 20 GB disk.
- Docker Engine 24+ va Compose plugin (`docker compose version`):
  ```sh
  curl -fsSL https://get.docker.com | sh
  ```
- Ochiq portlar: 22 (SSH), 80 va 443 (TCP), 443/UDP (HTTP/3, ixtiyoriy):
  ```sh
  ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp && ufw enable
  ```
- Serverdan tashqariga HTTPS: Let’s Encrypt (sertifikat), `cbu.uz` (MB valyuta kurslari), Docker Hub va npm (build).
- DNS tayyor bo‘lishi kerak (6-bo‘lim) — aks holda Caddy sertifikat ololmaydi.

## 2. Birinchi deploy

```sh
# 1) Kod
sudo mkdir -p /opt/puls && sudo chown "$USER" /opt/puls
git clone https://github.com/ButaevAA/pulsmedia.git /opt/puls   # repo yopiq bo‘lsa: deploy key yoki token
cd /opt/puls

# 2) Sozlamalar
cp .env.example .env
nano .env
```

`.env` da albatta to‘ldiring:

| O‘zgaruvchi | Qiymat |
|---|---|
| `PAYLOAD_SECRET` | `openssl rand -hex 32` natijasi |
| `NEXT_PUBLIC_SITE_URL` | `https://pulsnotes.uz` (oxirida slash yo‘q) |
| `POSTGRES_PASSWORD` | `openssl rand -hex 24` (faqat harf/raqam — URL ichiga tushadi) |
| `SITE_DOMAIN` | `pulsnotes.uz` |
| `ACME_EMAIL` | Let’s Encrypt ogohlantirishlari uchun email |

`DATABASE_URL` ni compose o‘zi `POSTGRES_*` dan yig‘adi. `CBU_FIXTURE`, `PULS_TODAY` va boshqa
test o‘zgaruvchilarini production’da **bo‘sh qoldiring**. `.env` ruxsatlari: `chmod 600 .env`.

```sh
# 3) Build va ishga tushirish (birinchi build 5–10 daqiqa)
export GIT_SHA=$(git rev-parse --short HEAD)
docker compose -f docker-compose.prod.yml up -d --build

# 4) Holat
docker compose -f docker-compose.prod.yml ps          # app: healthy bo‘lishi kerak
curl -s https://pulsnotes.uz/healthz/                  # {"ok":true,"db":"up","version":"<sha>"}

# 5) Boshlang‘ich ma’lumotlar: bo‘limlar, mualliflar, mavzular, sayt sozlamalari (idempotent)
docker compose -f docker-compose.prod.yml exec app node seed.mjs
# Footer sahifalari matni (faqat bo‘sh bo‘lsa; CMSdagi matnni hech qachon ustidan yozmaydi)
docker compose -f docker-compose.prod.yml exec app node seed-pages.mjs
```

Seed’siz bo‘lim sahifalari (`/uz/banklar/` va h.k.) ochilmaydi — bo‘limlar bazada bo‘lishi shart.
`seed.mjs` demo materiallar yoki foydalanuvchi yaratmaydi; V26 namunaviy materiallari
(`pnpm seed:v26`) faqat test uchun, production’da ishlatilmaydi.

Eslatma: `NEXT_PUBLIC_SITE_URL` image build’ida kodga yoziladi (canonical, sitemap, JSON-LD).
Domen o‘zgarsa — `.env` ni tuzating va `--build` bilan qayta yig‘ing.

## 3. Birinchi administrator

Bazada foydalanuvchi bo‘lmasa, `https://pulsnotes.uz/admin/` birinchi ochilganda
“birinchi foydalanuvchini yaratish” formasi chiqadi. Darhol o‘zingiz uchun kuchli parol bilan
admin yarating (bu sahifa ochiq turgan har kim uchun ishlaydi — deploy’dan keyin kechiktirmang).
Keyingi muharrirlarni `/admin` → Users bo‘limidan qo‘shing.

Email adapter hali ulanmagan: “parolni unutdim” xati yuborilmaydi (server logiga yoziladi).
Parolni admin boshqa foydalanuvchi uchun `/admin` orqali almashtiradi.

## 4. Yangilash

```sh
cd /opt/puls
./scripts/backup.sh                     # yangilashdan oldin zaxira (5-bo‘lim)
git fetch && git checkout <yangi-tag-yoki-main> && git pull --ff-only
export GIT_SHA=$(git rev-parse --short HEAD)
docker compose -f docker-compose.prod.yml up -d --build app
docker compose -f docker-compose.prod.yml logs -f app   # "Migrated: ..." va "Ready" ni kuting
curl -s https://pulsnotes.uz/healthz/                   # version yangi SHA bo‘lishi kerak
```

Migratsiyalar konteyner ishga tushganda avtomatik bajariladi (`scripts/docker-entrypoint.sh`).
Migratsiya xato bersa konteyner ishga tushmaydi (eski versiya allaqachon to‘xtagan bo‘ladi) —
7-bo‘limga qarang. Favqulodda holatda migratsiyasiz ishga tushirish: `.env` ga
`PULS_SKIP_MIGRATIONS=1` (keyin albatta olib tashlang).

Yangilashda ~10–30 soniya uzilish bo‘ladi (bitta konteyner). Har bir image `puls-app:<GIT_SHA>`
tegi bilan saqlanadi — bu orqaga qaytish uchun kerak. Eski image’larni vaqti-vaqti bilan tozalang:
`docker image ls puls-app` va `docker image rm puls-app:<eski-sha>` (oxirgi 3 tasini qoldiring).

## 5. Zaxira va tiklash

### Zaxira

`scripts/backup.sh` bazani (`pg_dump`, custom format) va media volume’ni (`tar.gz`)
`./backups/` ga yozadi, `RETENTION_DAYS` (standart 14) kundan eskilarini o‘chiradi.

```sh
chmod +x scripts/backup.sh
./scripts/backup.sh                     # qo‘lda
crontab -e                              # har kecha 03:15 (server vaqti)
15 3 * * * cd /opt/puls && ./scripts/backup.sh >> /var/log/puls-backup.log 2>&1
```

Sozlamalar: `BACKUP_DIR`, `RETENTION_DAYS`, `BACKUP_MEDIA=0` (faqat baza). Zaxira fayllari
`600` ruxsat bilan yaratiladi. **Zaxiralarni serverdan tashqariga ham ko‘chiring** (masalan,
`rsync`/`rclone` bilan boshqa joyga) — server yo‘qolsa, undagi zaxira ham yo‘qoladi.

### Tiklash

```sh
cd /opt/puls
C="docker compose -f docker-compose.prod.yml"

# Baza: app’ni to‘xtating, dump’ni yuklang (mavjud jadvallar almashtiriladi), app’ni yoqing.
$C stop app
$C exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < backups/db-YYYYMMDD-HHMMSS.dump
$C start app

# Media: arxivni volume’ga ochish (app ishlab turgan bo‘lishi kerak).
$C exec -T app sh -c 'tar -xzf - -C /app' < backups/media-YYYYMMDD-HHMMSS.tar.gz
```

Tiklashni vaqti-vaqti bilan sinab ko‘ring (masalan, test serverda). Bu buyruqlar
2026-12-12 da lokal compose stack’da tekshirilgan.

## 6. DNS (ahost.uz)

Domen DNS’i ahost.uz panelida. Kerakli yozuvlar (server: `77.83.192.142`):

| Turi | Nomi | Qiymati |
|------|------|---------|
| A | `@` (pulsnotes.uz) | `77.83.192.142` |
| A | `www` | `77.83.192.142` |

- AAAA (IPv6) yozuvini faqat serverda IPv6 haqiqatan sozlangan bo‘lsa qo‘shing — noto‘g‘ri
  AAAA Let’s Encrypt tekshiruvini buzadi.
- Ixtiyoriy CAA: `pulsnotes.uz. CAA 0 issue "letsencrypt.org"`.
- Tekshirish: `dig +short pulsnotes.uz` va `dig +short www.pulsnotes.uz` → server IP.
- `www.pulsnotes.uz` → `https://pulsnotes.uz` (301) Caddy’da; ilova (`src/proxy.ts`) ham zaxira
  sifatida shuni qiladi. HSTS (`max-age=1 yil`, subdomenlarsiz) faqat HTTPS production’da yuboriladi.

### Knowledge Hub (agents.pulsnotes.uz)

Knowledge Hub (PLAN.md 12.3 PR 13, GEO-08) — o‘sha ilova, alohida host: `https://agents.pulsnotes.uz/{til}/{bo‘lim}/`
(banks, fintech, payments, statistics, datasets, regulations, islamic-finance, research, questions, about, search).
Hub asosiy sayt bilan bir xil faktlarni ko‘rsatadi; nusxa bo‘ladigan sahifalar (tashkilot profili, lug‘at) asosiy saytga 301.

**DNS faqat egasi tasdiqlagandan keyin qo‘shiladi.** Kerakli yozuvlar (ahost.uz panelida):

| Turi | Nomi | Qiymati | Qachon |
|------|------|---------|--------|
| A (yoki CNAME → `pulsnotes.uz.`) | `agents` | `77.83.192.142` | Hub ishga tushirilganda |
| A (yoki CNAME → `pulsnotes.uz.`) | `api` | `77.83.192.142` | Keyinroq, alohida API hosti kerak bo‘lsa (hozir Caddy bloki yo‘q) |

- Caddy: `deploy/Caddyfile` dagi `agents.{$SITE_DOMAIN}` bloki (Let’s Encrypt sertifikati DNS yozuvi paydo bo‘lgach avtomatik).
  Bu hostda `/admin*` va `/api/*` 404 (faqat `/api/v1/*` va `/api/media/*` ochiq).
- Ilova hostni `src/proxy.ts` da taniydi: `HUB_HOST` (standart `agents.pulsnotes.uz`) yoki `agents.` bilan boshlanadigan har qanday host.
  `/` → 302 `/uz/`; `/openapi.json` → 301 `https://pulsnotes.uz/api/v1/openapi.json`; hub bo‘limi bo‘lmagan har qanday yo‘l → 301 asosiy saytga.
  Hub’ning o‘z `robots.txt` (asosiy sayt bilan bir xil “Indekslash yoqilgan” o‘chirgichi) va `sitemap.xml` (faqat indekslanadigan sahifalar) bor.
- Muhit o‘zgaruvchilari (`.env.example`): `HUB_HOST` (ixtiyoriy) va `NEXT_PUBLIC_HUB_URL` (standart `https://agents.pulsnotes.uz`;
  `NEXT_PUBLIC_*` sifatida build vaqtida kodga yoziladi — o‘zgartirsangiz image’ni qayta yig‘ing).
- Tekshirish (DNS’siz, serverda): `curl -sI -H 'Host: agents.pulsnotes.uz' http://127.0.0.1:3000/uz/` → 200;
  lokal: `http://agents.localhost:3000/uz/` (Chromium `*.localhost` ni 127.0.0.1 ga yo‘naltiradi).

## 7. Loglar va orqaga qaytarish

### Loglar

```sh
C="docker compose -f docker-compose.prod.yml"
$C logs -f app            # ilova (migratsiyalar, xatolar)
$C logs -f caddy          # HTTPS, so‘rovlar
$C logs --since 1h db
$C ps                     # holat va healthcheck
```

Loglar Docker json-file’da, har xizmat uchun 5 × 20 MB bilan cheklangan.

### Crawler log importi (GEO tahlil)

Caddy access log’i JSON formatda (`deploy/Caddyfile` → `log { format json }`). Bot so‘rovlarini
(Googlebot, Bingbot, YandexBot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot,
Applebot, boshqalar) kunlik agregat sonlarga aylantirish uchun log’ni eksport qilib, admin’ga yuklang:

```sh
# Masalan, haftada bir marta (Docker json-file faqat oxirgi ~100 MB ni saqlaydi):
$C logs caddy --no-log-prefix --since 168h > access-$(date +%F).json

# Yuklash (muharrir yoki admin; brauzerdagi payload-token cookie yoki API kalit bilan):
curl -X POST https://pulsnotes.uz/api/analytics-daily/import-crawl/ \
  -H "Authorization: JWT <token>" -F "file=@access-$(date +%F).json"
```

- Traefik variantida (10-bo‘lim) xizmat nomi `caddy` emas, `edge`.
- Natija: admin → Tahlil → “Kunlik hisoblagichlar” (`metric = crawl`; dim1 = bot, dim2 =
  `verified`/`unverified`, dim3 = `sahifa turi:holat`) va “Crawl log importlari” (fayl xeshi, davr).
- **Bir fayl ikki marta sanalmaydi:** sha256 bir xil bo‘lsa — 409. Qayta eksportda `--since`
  oraliqlari ustma-ust tushmasin (aks holda bir xil so‘rovlar ikki marta sanaladi).
- **Maxfiylik:** IP va User-Agent faqat import paytida xotirada ishlatiladi; bazaga faqat sonlar
  yoziladi. Yuklangandan keyin eksport faylini o‘chiring.
- **Verified:** Google/Bing/Yandex/Apple — forward-confirmed reverse DNS; OpenAI (gptbot.json,
  searchbot.json, chatgpt-user.json), Perplexity (perplexitybot.json), Anthropic
  (claude.com/crawling/bots.json) — rasmiy IP ro‘yxatlari. Server DNS’ga yoki bu manzillarga chiqa
  olmasa, so‘rovlar `unverified` bo‘ladi (hech qachon taxminan “verified” emas). Faqat User-Agent
  bo‘yicha aniqlangan bot “verified” emas.
- Birinchi tomon hodisalari (`/api/collect/`, cookie’siz, GPC/DNT hurmat qilinadi) va server
  hisoblagichlari (Markdown, Data API) har 10 soniyada bazaga yoziladi; `PULS_ANALYTICS_DISABLED=1`
  hammasini o‘chiradi, `PULS_ANALYTICS_FLUSH_MS` — yozish oralig‘i.

### Orqaga qaytarish (rollback)

```sh
cd /opt/puls
git log --oneline -5                              # oldingi ishlagan SHA’ni toping
git checkout <eski-sha>
export GIT_SHA=<eski-sha>
docker compose -f docker-compose.prod.yml up -d --no-build app   # image allaqachon bor
```

Migratsiyalar faqat oldinga yuradi. Yangi versiya bazaga migratsiya qo‘shgan bo‘lsa va eski
versiya u bilan ishlamasa — yangilashdan oldingi zaxiradan bazani tiklang (5-bo‘lim), keyin eski
image’ni ishga tushiring. Shuning uchun har yangilashdan oldin `./scripts/backup.sh`.

Kod darajasida ham orqaga qaytarish bor: `pnpm payload migrate:down` oxirgi **batch**ni (bitta yangilashda
qo‘llangan migratsiyalar to‘plamini) qaytaradi, bitta faylni emas. Har deploy faqat yangi migratsiyalarni
qo‘llaydi, shuning uchun u o‘z batch’i bo‘ladi. Birinchi o‘rnatish esa bitta katta batch: uni `migrate:down`
qilish butun sxemani o‘chiradi, shuning uchun productionda faqat zaxiradan tiklash ishlatiladi. Barcha
`down()` funksiyalari toza bazada sinovdan o‘tgan (PR 14).

## 8. Rejalashtirilgan nashr (jobs)

Payload Jobs `app` konteyneri ichida ishlaydi: `src/instrumentation.ts` server ishga tushganda
Payload’ni `cron: true` bilan ishga tushiradi, `jobs.autoRun` har daqiqada (`* * * * *`, `default`
navbati) vazifalarni bajaradi. Alohida worker yoki tashqi cron kerak emas.

- **Vazifalar:** rejalashtirilgan nashr va nashrdan olish (Payload `schedulePublish`). Nashr vaqtida
  rol, tasdiq (`approved`) va nashrga tayyorlik qayta tekshiriladi. Tayyor bo‘lmasa material nashr
  qilinmaydi, vazifa qayta urinmaydi (`retries: 0`), sababi audit log’ga (`schedule_failed`) va
  materialning “Nashrga tayyorlik” panelida yoziladi.
- **Vaqt mintaqasi:** admin faqat Asia/Samarkand (UTC+5) ni taklif qiladi; baza UTC saqlaydi,
  server vaqt mintaqasi ahamiyatsiz.
- **Bitta nusxa:** `app` bitta nusxada ishlasin. Bir nechta replika bo‘lsa, jobs faqat bittasida
  yoqiladi, qolganlarida `PAYLOAD_DISABLE_JOBS=1`. Production’dagi asosiy `app`da bu o‘zgaruvchi
  qo‘yilmasin. `seed`, `seed:v26`, `smoke:publish` skriptlari uni o‘zi qo‘yadi.
- **Build vaqtida ishlamaydi** (`NEXT_PHASE` tekshiruvi), DB ishga tushishda o‘chiq bo‘lsa ham sayt
  ishga tushadi (xato logga yoziladi).
- **Kuzatish:** admin → Tizim → Audit log (`schedule_failed`, `publish`); `docker compose logs app`
  da muvaffaqiyatsiz vazifa uzun JSON xato bloki bilan chiqadi. Qayta urinish: muallif/muharrir
  sababni tuzatib, nashr vaqtini qayta belgilaydi.
- **Ruxsat:** jobs endpointlari (run/queue/cancel) faqat muharrir va admin uchun.

## 9. Hal qilinmagan masalalar

- **Email**: email adapter yo‘q (parolni tiklash, bildirishnomalar ishlamaydi). Qaysi xizmat
  (mahalliy SMTP?) — egasi qaror qiladi.
- **Media saqlash**: hozir mahalliy disk (`media` volume). S3-mos saqlash (`@payloadcms/storage-s3`)
  ulanmagan: plagin `media` jadvaliga yangi ustun qo‘shadi, ya’ni alohida sxema migratsiyasi va
  mavjud fayllarni ko‘chirish kerak. Agar kerak bo‘lsa — alohida vazifa (O‘zbekistondagi saqlash
  talabini hisobga olib, mahalliy provayder).
- **Zaxirani serverdan tashqariga** ko‘chirish manzili (boshqa server, mahalliy S3).
- **Monitoring**: `/healthz/` tayyor; tashqi uptime tekshiruvi va ogohlantirish kanali tanlanmagan.
- **Markdown versiya**: maqola URL’i `Accept: text/markdown` bo‘lsa Markdown qaytaradi. Next.js HTML javobida `Vary: Accept` ni o‘chirib yuboradi, shuning uchun uni reverse proxy qo‘shadi (Caddyfile’dagi `@article`). Boshqa proxy (masalan Traefik) ishlatilsa, `/{lang}/{bo‘lim}/{slug}/` javoblariga `Vary: Accept` qo‘shing; CDN qo‘shilsa ham shu shart.
- **CDN**: yo‘q (Cloudflare ishlatilmaydi). Caddy statik fayllarni uzoq kesh bilan beradi.
- **Server o‘lchami** va swap, avtomatik xavfsizlik yangilanishlari (`unattended-upgrades`).
- **Telegram** — keyingi bosqich. **IndexNow** tayyor: `INDEXNOW_KEY` qo‘yilsa va CMSdagi “Indekslash yoqilgan” belgilansa ishlaydi.
- **Indekslash:** CMS → Sayt sozlamalari → “Indekslash yoqilgan” standart o‘chiq (robots.txt `Disallow: /`). Domen ishga tushgach egasi yoqadi.
- **`NEXT_PUBLIC_SITE_URL`** production’da `https://pulsnotes.uz` bo‘lishi shart (canonical, sitemap, admin cookie tekshiruvi).
- **CI’dan avtomatik deploy** yo‘q: deploy qo‘lda (4-bo‘lim). CI faqat image’ni yig‘ib, sinab ko‘radi.

## 10. Umumiy server: Traefik ortida (`docker-compose.traefik.yml`)

pulsnotes.uz serveri (`77.83.192.142`, foydalanuvchi `vm-user`, sudo) boshqa loyihalar bilan umumiy:

- 80/443 ni faqat **Traefik** (`/opt/traefik`, v3) egallaydi; har loyiha uning ortida Docker labels
  bilan ulanadi, `ports:` ochilmaydi. Tashqi tarmoq: `proxy`. Sertifikat: certresolver `le`
  (Let’s Encrypt, HTTP challenge). Entrypoint: `websecure`. Umumiy middleware’lar `@file` orqali.
- `/opt/puls` va `puls_*` volume’lar — **boshqa, eski loyiha** (Puls Ecosystem). Ularga tegmang.
  Shu sababli bu sayt `/opt/pulsmedia` da, compose loyiha nomi `pulsmedia`
  (volume’lar: `pulsmedia_pgdata`, `pulsmedia_media`). `docker-compose.prod.yml` dagi `name: puls`
  bu serverda eski bazaga ulanib qolardi — uni bu yerda ishga tushirmang.
- RAM kam (3,8 GB, boshqa loyihalar bilan umumiy): `app` 1 GB, `db` 512 MB bilan cheklangan.
  Next.js build’i serverda qilinmaydi — image boshqa mashinada yig‘ilib, ssh orqali keltiriladi.
- Xavfsizlik sarlavhalarini ilova o‘zi beradi (`next.config.mjs`). Serverdagi umumiy
  `secure-headers@file` `X-Frame-Options: DENY` qo‘yadi va CMS live preview’ni buzadi —
  shuning uchun ulanmagan. `www` → apex 301 — `pulsmedia-www` middleware (va zaxira sifatida `src/proxy.ts`).

### 10.1. Birinchi o‘rnatish (serverda)

```sh
sudo mkdir -p /opt/pulsmedia && sudo chown vm-user: /opt/pulsmedia
docker network inspect proxy >/dev/null   # Traefik tarmog‘i bor bo‘lishi kerak
```

Kod (repo yopiq, serverda GitHub kaliti saqlanmaydi) — repo nusxasi bor mashinadan:

```sh
git fetch origin main
SHA=$(git rev-parse --short origin/main)
git archive --format=tar origin/main | ssh vm-user@77.83.192.142 'tar -x -C /opt/pulsmedia'
ssh vm-user@77.83.192.142 "echo $SHA > /opt/pulsmedia/REVISION"
```

`.env` (serverda, qiymatlarni o‘sha yerda yarating, hech qayerga chiqarmang):

```sh
cd /opt/pulsmedia && cp .env.example .env && chmod 600 .env
sed -i "s|^PAYLOAD_SECRET=.*|PAYLOAD_SECRET=$(openssl rand -hex 32)|" .env
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" .env
sed -i "s|^NEXT_PUBLIC_SITE_URL=.*|NEXT_PUBLIC_SITE_URL=https://pulsnotes.uz|" .env
# SITE_DOMAIN=pulsnotes.uz (standart). ACME_EMAIL bu variantda ishlatilmaydi (sertifikat — Traefik’da).
```

### 10.2. Image’ni yig‘ish va keltirish

Server arxitekturasini tekshiring (`ssh … uname -m`: `x86_64` → `linux/amd64`). Docker bor
mashinada (Apple Silicon’da emulyatsiya bilan 15–30 daqiqa):

```sh
SHA=$(git rev-parse --short origin/main)
git archive --format=tar origin/main | (rm -rf /tmp/pulsmedia-build && mkdir /tmp/pulsmedia-build && tar -x -C /tmp/pulsmedia-build)
docker buildx build --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_SITE_URL=https://pulsnotes.uz --build-arg GIT_SHA=$SHA \
  -t pulsmedia-app:$SHA --load /tmp/pulsmedia-build
docker save pulsmedia-app:$SHA | gzip | ssh vm-user@77.83.192.142 'gunzip | docker load'
```

### 10.3. Ishga tushirish va tekshirish (serverda)

```sh
cd /opt/pulsmedia
C="docker compose -f docker-compose.traefik.yml"
GIT_SHA=$(cat REVISION) $C up -d --no-build
$C ps                                     # app: healthy
$C exec app node seed.mjs                 # bo‘limlar, mualliflar, mavzular (idempotent; demo yo‘q)
$C exec app node seed-pages.mjs           # footer sahifalari matni (Loyiha haqida, Premium, siyosat, tuzatishlar, aloqa) — faqat bo‘sh bo‘lsa
curl -s https://pulsnotes.uz/healthz/     # {"ok":true,"db":"up","version":"<sha>"}
curl -sI https://www.pulsnotes.uz/ | head -3   # 301 → https://pulsnotes.uz/
```

So‘ng darhol 3-bo‘lim: `/admin/` da birinchi administratorni yarating.

### 10.4. Yangilash, zaxira, orqaga qaytarish

- Yangilash: 10.1 dagi `git archive` (yangi SHA, `REVISION`) + 10.2 + `GIT_SHA=$(cat REVISION) $C up -d --no-build app`.
  Undan oldin zaxira.
- Zaxira: `COMPOSE_FILE=docker-compose.traefik.yml ./scripts/backup.sh`. Cron (vm-user):
  `15 3 * * * cd /opt/pulsmedia && COMPOSE_FILE=docker-compose.traefik.yml ./scripts/backup.sh >> /opt/pulsmedia/backup.log 2>&1`
- Orqaga qaytarish: eski `pulsmedia-app:<sha>` image serverda qoladi →
  `GIT_SHA=<eski-sha> $C up -d --no-build app` (migratsiyalar haqida 7-bo‘limga qarang).
- Hech qachon `down -v` va Traefik/boshqa loyihalar sozlamalarini o‘zgartirmang.

### 10.5. Botlar uchun access log (`edge`)

Traefik’ning umumiy access log’ida User-Agent yo‘q, uning sozlamalariga esa tegilmaydi. Shuning uchun
so‘rovlar Traefik → `edge` (ichki Caddy, `deploy/Caddyfile.traefik`) → `app` yo‘lidan o‘tadi:

- `edge` faqat JSON access log yozadi (User-Agent, haqiqiy mijoz IP’si `client_ip` — Traefik’ning
  `X-Forwarded-For` qiymatidan) va maqola URL’lariga `Vary: Accept` qo‘shadi. HTTPS, www → apex, gzip — Traefik’da.
- Cookie va Authorization sarlavhalari logda `REDACTED` bo‘ladi (Caddy standarti).
- Log: `$C logs edge --no-log-prefix --since 24h` (Docker json-file, 5 × 50 MB). Admin’ga import —
  yuqoridagi “Crawler log importi” bo‘limi, faqat `caddy` o‘rniga `edge`.
- `app` endi faqat ichki tarmoqda; Traefik label’lari `edge` xizmatida (port 8080).
- `edge` ilovaga faqat `pulsmedia-app:3000` orqali murojaat qiladi. `app:3000` ishlatmang: `edge` umumiy
  `proxy` tarmog‘ida ham, u yerda `app` nomi boshqa loyihaga (das-factory) tegishli — 2026-12-14 dagi
  deploy shu sababli boshqa saytni ko‘rsatgan va orqaga qaytarilgan.
- Deploydan keyin darhol: `curl -s https://pulsnotes.uz/healthz/` javobida `"version"` puls SHA’si bo‘lishi shart.
- Faqat compose/Caddyfile o‘zgarganda app image qayta yig‘ilmaydi: yangi fayllarni keltiring
  (10.1 dagi `git archive`), lekin `GIT_SHA` ni **ishlab turgan image** SHA’siga qo‘ying:
  `GIT_SHA=<joriy-sha> $C up -d --no-build`.

## 11. Nashr API’si (Hamdam)

Servis hisoblari uchun alohida API: `/api/editorial/v1/` (rasm yuklash, uch tilli qoralama, uch tilni birga nashr).
Topshirish hujjati, kalitlar, sozlamalar: [`docs/editorial-api/API_HANDOFF.md`](editorial-api/API_HANDOFF.md);
migratsiya va orqaga qaytarish: [`docs/editorial-api/MIGRATION_ROLLBACK.md`](editorial-api/MIGRATION_ROLLBACK.md).

- Asosiy saytda `EDITORIAL_API_ENV` qo‘yilmaydi (standart `live`); sinov serverida `EDITORIAL_API_ENV=test`.
- Kalitlar faqat server ichida: `docker compose -f docker-compose.traefik.yml exec -T app node editorial-api-keys.mjs …`
  (`out=` fayliga yoziladi, 600 ruxsat; ekranga chiqmaydi). Bazada faqat xesh saqlanadi.
- O‘chirish: `.env` ga `EDITORIAL_API_ENABLED=0` va `up -d app`.

## Ilova: lokal tekshiruv

```sh
docker build --build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 -t puls:local .
# Korporativ proxy orqasida bo‘lsangiz: --secret id=ca,src=/yo‘l/ca.crt
docker run --rm -p 3000:3000 \
  -e DATABASE_URL=postgres://puls:puls@host.docker.internal:5432/puls \
  -e PAYLOAD_SECRET=local-only puls:local
curl -s localhost:3000/healthz/
```

`/healthz/` javobi: `200 {"ok":true,"db":"up","version":"<GIT_SHA>"}` yoki baza ishlamasa
`503 {"ok":false,"db":"down",...}`. Hech qanday maxfiy ma’lumot qaytarilmaydi.
