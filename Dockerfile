# syntax=docker/dockerfile:1
# puls. sayt + CMS (Next.js 16 standalone + Payload 3). Production image.
#
#   docker build --build-arg GIT_SHA=$(git rev-parse --short HEAD) -t puls:latest .
#
# NEXT_PUBLIC_SITE_URL build vaqtida kodga yoziladi (canonical, JSON-LD, HSTS qarori), shuning
# uchun image aniq domen uchun yig‘iladi. Build’da baza kerak emas (PULS_BUILD_WITHOUT_DB=1).
# Batafsil: docs/DEPLOY.md.

ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# 1. Bog‘liqliklar (lockfile o‘zgarmasa kesh qayta ishlatiladi).
FROM base AS deps
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
# Ixtiyoriy: korporativ proxy CA (docker build --secret id=ca,src=ca.crt). Odatda kerak emas.
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    pnpm install --frozen-lockfile

# 2. Build: .next/standalone + dist/migrate-prod.mjs, dist/seed-prod.mjs (payload CLI’siz skriptlar).
FROM base AS build
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
COPY --from=deps /root/.cache/node/corepack /root/.cache/node/corepack
ARG NEXT_PUBLIC_SITE_URL=https://pulsnotes.uz
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} PULS_STANDALONE=1 PULS_BUILD_WITHOUT_DB=1
# Build vaqtidagi soxta qiymatlar: baza ulanmaydi, sir image’ga tushmaydi.
RUN DATABASE_URL=postgres://build:build@127.0.0.1:1/build PAYLOAD_SECRET=build-only \
    pnpm build && pnpm build:scripts

# 3. Runtime: faqat standalone server, statik fayllar, migratsiya va seed skriptlari. root emas.
FROM base AS run
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 puls && adduser -S -u 1001 -G puls puls
COPY --from=build --chown=puls:puls /app/.next/standalone ./
COPY --from=build --chown=puls:puls /app/.next/static ./.next/static
COPY --from=build --chown=puls:puls /app/public ./public
COPY --from=build --chown=puls:puls /app/dist/migrate-prod.mjs ./migrate.mjs
COPY --from=build --chown=puls:puls /app/dist/seed-prod.mjs ./seed.mjs
COPY --from=build --chown=puls:puls /app/dist/seed-pages-prod.mjs ./seed-pages.mjs
COPY --from=build --chown=puls:puls /app/dist/import-articles-prod.mjs ./import-articles.mjs
COPY --from=build --chown=puls:puls /app/dist/indexing-prod.mjs ./indexing.mjs
COPY --from=build --chown=puls:puls /app/dist/editorial-api-keys-prod.mjs ./editorial-api-keys.mjs
COPY --chown=puls:puls scripts/docker-entrypoint.sh ./docker-entrypoint.sh
# media/ — mahalliy media fayllari (volume); .next/cache — ISR keshi.
RUN mkdir -p media .next/cache && chown puls:puls media .next/cache && chmod +x docker-entrypoint.sh
USER puls
ARG GIT_SHA=
ENV GIT_SHA=${GIT_SHA}
EXPOSE 3000
VOLUME ["/app/media"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/healthz/ || exit 1
# Avval migratsiyalar (PULS_SKIP_MIGRATIONS=1 bo‘lsa o‘tkaziladi), keyin server.
CMD ["./docker-entrypoint.sh"]
