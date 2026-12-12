import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { classifySource, claimTypes, hostOf, mapClaimTypeToLegacy, mapLegacyClaimType, normalizeUrl, sourceDisplayName } from '../lib/sources'

/**
 * PR 8 (1-qism): manba / fakt modeli (PLAN.md 12.3, addendum 4.3, 12).
 *
 * Sxema (qo‘shimcha): `sources` kolleksiyasi; articles.sources[] → ref, kind; articles.facts[] → value, currency, sourceRef,
 * locator, eventDate, announcedAt, effectiveAt; articles → intent (localized), targetEntities, relatedEntities (rels), geoCoverage.
 * claimType to‘plami: fact | opinion | estimate | statement → fact | calculation | estimate | forecast
 * (opinion → estimate, statement → fact; asl qiymatlar `_p8_claim_type_backup` jadvalida saqlanadi, down() ularni qaytaradi).
 *
 * Ma’lumot (destruktiv emas): mavjud materiallardagi sources[].url va facts[].sourceUrl dan `sources` hujjatlari yaratiladi,
 * qatorlarga ref / sourceRef / kind yoziladi (asosiy jadval va versiyalar). Mavjud nom, URL va boshqa maydonlarga tegilmaydi.
 *
 * Rollback: down() faqat shu migratsiya qo‘shganini olib tashlaydi (sources jadvali, yangi ustunlar va turlar) va claimType’ni
 * eski to‘plamga qaytaradi (zaxiradagi asl qiymat ustun; zaxirasi yo‘q calculation → fact, forecast → estimate).
 *
 * Eslatma: generator 7-bosqichdagi parallel migratsiyalar (audit_log, approved_at, *_tz, indexing_enabled) obyektlarini ham
 * qo‘shgan edi — ular allaqachon 20261210_193031 / 20261210_192516 da yaratilgan, shu sabab bu yerdan olib tashlandi.
 */

type Db = MigrateUpArgs['db']
const rows = async <T>(db: Db, q: ReturnType<typeof sql>) => ((await db.execute(q)) as unknown as { rows: T[] }).rows

const FACT_TABLES = [
  { table: 'articles_facts', enumName: 'enum_articles_facts_claim_type' },
  { table: '_articles_v_version_facts', enumName: 'enum__articles_v_version_facts_claim_type' },
] as const
const LEGACY_CLAIM_TYPES = ['fact', 'opinion', 'estimate', 'statement'] as const
const BACKUP = '_p8_claim_type_backup'

/** CASE ifodasi — qiymatlar src/lib/sources.ts dagi (testlangan) funksiyadan. */
const caseExpr = (from: readonly string[], map: (v: string) => string | null, fallback: string) =>
  `CASE "claim_type" ${from.map((v) => `WHEN '${v}' THEN '${map(v)}'`).join(' ')} ELSE '${fallback}' END`

async function linkSources(db: Db) {
  const orgs = await rows<{ id: number; website: string | null }>(db, sql`SELECT "id", "website" FROM "organizations" WHERE coalesce("website", '') <> '' ORDER BY "id"`)
  const srcRows = [
    ...(await rows<{ id: string; url: string; name: string | null }>(db, sql`SELECT "id"::text AS "id", "url", "name" FROM "articles_sources" WHERE "url" IS NOT NULL ORDER BY "_parent_id", "_order"`)).map((r) => ({ ...r, table: 'articles_sources' as const })),
    ...(await rows<{ id: string; url: string; name: string | null }>(db, sql`SELECT "id"::text AS "id", "url", "name" FROM "_articles_v_version_sources" WHERE "url" IS NOT NULL ORDER BY "_parent_id", "_order"`)).map((r) => ({ ...r, table: '_articles_v_version_sources' as const })),
  ]
  const factRows = [
    ...(await rows<{ id: string; url: string }>(db, sql`SELECT "id"::text AS "id", "source_url" AS "url" FROM "articles_facts" WHERE coalesce("source_url", '') <> ''`)).map((r) => ({ ...r, table: 'articles_facts' as const })),
    ...(await rows<{ id: string; url: string }>(db, sql`SELECT "id"::text AS "id", "source_url" AS "url" FROM "_articles_v_version_facts" WHERE coalesce("source_url", '') <> ''`)).map((r) => ({ ...r, table: '_articles_v_version_facts' as const })),
  ]

  // Normalizatsiya qilingan URL → nom (birinchi uchragan sources[] nomi, bo‘lmasa host).
  const names = new Map<string, string>()
  for (const r of srcRows) {
    const key = normalizeUrl(r.url)
    if (hostOf(key) && !names.has(key) && r.name?.trim()) names.set(key, r.name.trim())
  }
  for (const r of [...srcRows, ...factRows]) {
    const key = normalizeUrl(r.url)
    if (hostOf(key) && !names.has(key)) names.set(key, hostOf(key))
  }

  const created = new Map<string, { id: number; kind: string }>()
  for (const [url, name] of names) {
    const c = classifySource(url, orgs.map((o) => o.website))
    const orgId = c.orgIndex >= 0 ? orgs[c.orgIndex].id : null
    const [doc] = await rows<{ id: number }>(
      db,
      sql`INSERT INTO "sources" ("name", "url", "kind", "source_type", "organization_id", "display_name")
          VALUES (${name}, ${url}, ${c.kind}::"enum_sources_kind", ${c.sourceType}::"enum_sources_source_type", ${orgId}, ${sourceDisplayName(name, null, url)})
          ON CONFLICT ("url") DO UPDATE SET "url" = EXCLUDED."url" RETURNING "id"`,
    )
    created.set(url, { id: doc.id, kind: c.kind })
  }

  for (const r of srcRows) {
    const s = created.get(normalizeUrl(r.url))
    if (!s) continue
    if (r.table === 'articles_sources')
      await db.execute(sql`UPDATE "articles_sources" SET "ref_id" = ${s.id}, "kind" = coalesce("kind", ${s.kind}::"enum_articles_sources_kind") WHERE "id" = ${r.id} AND "ref_id" IS NULL`)
    else
      await db.execute(sql`UPDATE "_articles_v_version_sources" SET "ref_id" = ${s.id}, "kind" = coalesce("kind", ${s.kind}::"enum__articles_v_version_sources_kind") WHERE "id" = ${Number(r.id)} AND "ref_id" IS NULL`)
  }
  for (const r of factRows) {
    const s = created.get(normalizeUrl(r.url))
    if (!s) continue
    if (r.table === 'articles_facts') await db.execute(sql`UPDATE "articles_facts" SET "source_ref_id" = ${s.id} WHERE "id" = ${r.id} AND "source_ref_id" IS NULL`)
    else await db.execute(sql`UPDATE "_articles_v_version_facts" SET "source_ref_id" = ${s.id} WHERE "id" = ${Number(r.id)} AND "source_ref_id" IS NULL`)
  }
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_articles_sources_kind" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum_articles_geo_coverage" AS ENUM('uzbekistan', 'central-asia', 'cis', 'global');
  CREATE TYPE "public"."enum__articles_v_version_sources_kind" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum__articles_v_version_geo_coverage" AS ENUM('uzbekistan', 'central-asia', 'cis', 'global');
  CREATE TYPE "public"."enum_sources_kind" AS ENUM('primary', 'secondary');
  CREATE TYPE "public"."enum_sources_source_type" AS ENUM('regulator', 'government', 'bank', 'company', 'statistics', 'media', 'research', 'other');
  CREATE TYPE "public"."enum_sources_language" AS ENUM('uz', 'ru', 'en', 'other');
  CREATE TABLE "sources" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"title" varchar,
  	"url" varchar NOT NULL,
  	"kind" "enum_sources_kind" DEFAULT 'secondary',
  	"source_type" "enum_sources_source_type",
  	"organization_id" integer,
  	"document_date" timestamp(3) with time zone,
  	"language" "enum_sources_language",
  	"last_checked_at" timestamp(3) with time zone,
  	"notes" varchar,
  	"display_name" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  ALTER TABLE "articles_sources" ADD COLUMN "ref_id" integer;
  ALTER TABLE "articles_sources" ADD COLUMN "kind" "enum_articles_sources_kind";
  ALTER TABLE "articles_facts" ADD COLUMN "value" numeric;
  ALTER TABLE "articles_facts" ADD COLUMN "currency" varchar;
  ALTER TABLE "articles_facts" ADD COLUMN "source_ref_id" integer;
  ALTER TABLE "articles_facts" ADD COLUMN "locator" varchar;
  ALTER TABLE "articles_facts" ADD COLUMN "event_date" timestamp(3) with time zone;
  ALTER TABLE "articles_facts" ADD COLUMN "announced_at" timestamp(3) with time zone;
  ALTER TABLE "articles_facts" ADD COLUMN "effective_at" timestamp(3) with time zone;
  ALTER TABLE "articles" ADD COLUMN "geo_coverage" "enum_articles_geo_coverage";
  ALTER TABLE "articles_locales" ADD COLUMN "intent" varchar;
  ALTER TABLE "_articles_v_version_sources" ADD COLUMN "ref_id" integer;
  ALTER TABLE "_articles_v_version_sources" ADD COLUMN "kind" "enum__articles_v_version_sources_kind";
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "value" numeric;
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "currency" varchar;
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "source_ref_id" integer;
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "locator" varchar;
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "event_date" timestamp(3) with time zone;
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "announced_at" timestamp(3) with time zone;
  ALTER TABLE "_articles_v_version_facts" ADD COLUMN "effective_at" timestamp(3) with time zone;
  ALTER TABLE "_articles_v" ADD COLUMN "version_geo_coverage" "enum__articles_v_version_geo_coverage";
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_intent" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sources_id" integer;
  ALTER TABLE "sources" ADD CONSTRAINT "sources_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "sources_url_idx" ON "sources" USING btree ("url");
  CREATE INDEX "sources_organization_idx" ON "sources" USING btree ("organization_id");
  CREATE INDEX "sources_updated_at_idx" ON "sources" USING btree ("updated_at");
  CREATE INDEX "sources_created_at_idx" ON "sources" USING btree ("created_at");
  ALTER TABLE "articles_sources" ADD CONSTRAINT "articles_sources_ref_id_sources_id_fk" FOREIGN KEY ("ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles_facts" ADD CONSTRAINT "articles_facts_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v_version_sources" ADD CONSTRAINT "_articles_v_version_sources_ref_id_sources_id_fk" FOREIGN KEY ("ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v_version_facts" ADD CONSTRAINT "_articles_v_version_facts_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sources_fk" FOREIGN KEY ("sources_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_sources_ref_idx" ON "articles_sources" USING btree ("ref_id");
  CREATE INDEX "articles_facts_source_ref_idx" ON "articles_facts" USING btree ("source_ref_id");
  CREATE INDEX "_articles_v_version_sources_ref_idx" ON "_articles_v_version_sources" USING btree ("ref_id");
  CREATE INDEX "_articles_v_version_facts_source_ref_idx" ON "_articles_v_version_facts" USING btree ("source_ref_id");
  CREATE INDEX "payload_locked_documents_rels_sources_id_idx" ON "payload_locked_documents_rels" USING btree ("sources_id");`)

  // claimType: asl qiymatlar zaxiraga, keyin yangi to‘plamga moslash.
  await db.execute(sql.raw(`CREATE TABLE IF NOT EXISTS "${BACKUP}" ("table_name" varchar NOT NULL, "row_id" varchar NOT NULL, "old_value" varchar NOT NULL, PRIMARY KEY ("table_name", "row_id"))`))
  const keep = claimTypes.map((v) => `'${v}'`).join(', ')
  for (const { table, enumName } of FACT_TABLES) {
    await db.execute(
      sql.raw(`
  INSERT INTO "${BACKUP}" ("table_name", "row_id", "old_value")
    SELECT '${table}', "id"::text, "claim_type"::text FROM "${table}" WHERE "claim_type" IS NOT NULL AND "claim_type"::text NOT IN (${keep})
    ON CONFLICT DO NOTHING;
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DATA TYPE text;
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DEFAULT 'fact'::text;
  UPDATE "${table}" SET "claim_type" = ${caseExpr(LEGACY_CLAIM_TYPES, (v) => mapLegacyClaimType(v), 'fact')} WHERE "claim_type" IS NOT NULL;
  DROP TYPE "public"."${enumName}";
  CREATE TYPE "public"."${enumName}" AS ENUM(${keep});
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DEFAULT 'fact'::"public"."${enumName}";
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DATA TYPE "public"."${enumName}" USING "claim_type"::"public"."${enumName}";`),
    )
  }

  await linkSources(db)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  const legacy = LEGACY_CLAIM_TYPES.map((v) => `'${v}'`).join(', ')
  for (const { table, enumName } of FACT_TABLES) {
    await db.execute(
      sql.raw(`
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DATA TYPE text;
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DEFAULT 'fact'::text;
  UPDATE "${table}" SET "claim_type" = ${caseExpr(claimTypes, (v) => mapClaimTypeToLegacy(v), 'fact')} WHERE "claim_type" IS NOT NULL;
  UPDATE "${table}" t SET "claim_type" = b."old_value" FROM "${BACKUP}" b WHERE b."table_name" = '${table}' AND b."row_id" = t."id"::text;
  DROP TYPE "public"."${enumName}";
  CREATE TYPE "public"."${enumName}" AS ENUM(${legacy});
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DEFAULT 'fact'::"public"."${enumName}";
  ALTER TABLE "${table}" ALTER COLUMN "claim_type" SET DATA TYPE "public"."${enumName}" USING "claim_type"::"public"."${enumName}";`),
    )
  }
  await db.execute(sql.raw(`DROP TABLE IF EXISTS "${BACKUP}"`))

  await db.execute(sql`
  DELETE FROM "payload_locked_documents_rels" WHERE "sources_id" IS NOT NULL;
  DROP TABLE "sources" CASCADE;
  ALTER TABLE "articles_sources" DROP CONSTRAINT IF EXISTS "articles_sources_ref_id_sources_id_fk";
  ALTER TABLE "articles_facts" DROP CONSTRAINT IF EXISTS "articles_facts_source_ref_id_sources_id_fk";
  ALTER TABLE "_articles_v_version_sources" DROP CONSTRAINT IF EXISTS "_articles_v_version_sources_ref_id_sources_id_fk";
  ALTER TABLE "_articles_v_version_facts" DROP CONSTRAINT IF EXISTS "_articles_v_version_facts_source_ref_id_sources_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_sources_fk";
  DROP INDEX "articles_sources_ref_idx";
  DROP INDEX "articles_facts_source_ref_idx";
  DROP INDEX "_articles_v_version_sources_ref_idx";
  DROP INDEX "_articles_v_version_facts_source_ref_idx";
  DROP INDEX "payload_locked_documents_rels_sources_id_idx";
  ALTER TABLE "articles_sources" DROP COLUMN "ref_id";
  ALTER TABLE "articles_sources" DROP COLUMN "kind";
  ALTER TABLE "articles_facts" DROP COLUMN "value";
  ALTER TABLE "articles_facts" DROP COLUMN "currency";
  ALTER TABLE "articles_facts" DROP COLUMN "source_ref_id";
  ALTER TABLE "articles_facts" DROP COLUMN "locator";
  ALTER TABLE "articles_facts" DROP COLUMN "event_date";
  ALTER TABLE "articles_facts" DROP COLUMN "announced_at";
  ALTER TABLE "articles_facts" DROP COLUMN "effective_at";
  ALTER TABLE "articles" DROP COLUMN "geo_coverage";
  ALTER TABLE "articles_locales" DROP COLUMN "intent";
  ALTER TABLE "_articles_v_version_sources" DROP COLUMN "ref_id";
  ALTER TABLE "_articles_v_version_sources" DROP COLUMN "kind";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "value";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "currency";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "source_ref_id";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "locator";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "event_date";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "announced_at";
  ALTER TABLE "_articles_v_version_facts" DROP COLUMN "effective_at";
  ALTER TABLE "_articles_v" DROP COLUMN "version_geo_coverage";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_intent";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sources_id";
  DROP TYPE "public"."enum_articles_sources_kind";
  DROP TYPE "public"."enum_articles_geo_coverage";
  DROP TYPE "public"."enum__articles_v_version_sources_kind";
  DROP TYPE "public"."enum__articles_v_version_geo_coverage";
  DROP TYPE "public"."enum_sources_kind";
  DROP TYPE "public"."enum_sources_source_type";
  DROP TYPE "public"."enum_sources_language";`)
}
