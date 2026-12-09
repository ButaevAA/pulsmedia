# puls. sayt + CMS (Next.js + Payload). Preview/production uchun.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Build vaqtida baza kerak bo‘lmasligi uchun sahifalar ISR/SSR bilan ishlaydi.
RUN pnpm build

FROM base AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app ./
EXPOSE 3000
# Ishga tushishda migratsiyalar qo‘llanadi, keyin server.
CMD ["sh", "-c", "pnpm migrate && pnpm start"]
