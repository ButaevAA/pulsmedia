import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import type { Locale } from '../lib/i18n'
import { mapLegacyDocument, type LegacyDocument } from '../lib/regulations'

/**
 * PR 9 (regs): “Hujjatlar va regulyatsiya” — `regulations` kolleksiyasi (versiyalar + draft), Articles `regulations` (rels).
 * Faqat qo‘shimcha (additive): mavjud jadval/ustunlar o‘zgarmaydi. `status` maydoni enumName bilan
 * (`enum_regulations_doc_status`), chunki `enum_regulations_status` drafts’ning `_status`iga tegishli.
 *
 * Ma’lumot (destruktiv emas): har bir Organizations.documents[] qatori bitta nashr qilingan `regulations` yozuviga ko‘chiriladi
 * (src/lib/regulations.ts → mapLegacyDocument, testlangan): nom va maqom matni (har til), sana, havola; tashkilot — chiqargan
 * (issuer) yoki tegishli (affectedEntities). `legacy_key` = organizations:<org>:documents:<qator>. Eski massivga tegilmaydi
 * (admin’da “eski — ko‘chirildi”, sahifa uchun zaxira).
 *
 * Rollback: down() yangi jadval, ustun va turlarni o‘chiradi (ko‘chirilgan nusxalar ham); eski massiv joyida qoladi.
 */

type Db = MigrateUpArgs['db']
const rows = async <T>(db: Db, q: ReturnType<typeof sql>) => ((await db.execute(q)) as unknown as { rows: T[] }).rows

async function copyLegacyDocuments(db: Db) {
  const orgs = await rows<{ id: number; slug: string; type: string | null }>(db, sql`SELECT "id", "slug", "type"::text AS "type" FROM "organizations"`)
  const byId = new Map(orgs.map((o) => [o.id, o]))
  const docRows = await rows<{ id: string; parent: number; date: string | null; url: string | null }>(
    db,
    sql`SELECT "id", "_parent_id" AS "parent", to_char("date" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "date", "url" FROM "organizations_documents" ORDER BY "_parent_id", "_order"`,
  )
  const locRows = await rows<{ parent: string; locale: Locale; title: string | null; status: string | null }>(
    db,
    sql`SELECT "_parent_id" AS "parent", "_locale"::text AS "locale", "title", "status" FROM "organizations_documents_locales"`,
  )
  const taken = new Set((await rows<{ slug: string }>(db, sql`SELECT "slug" FROM "regulations" WHERE "slug" IS NOT NULL`)).map((r) => r.slug))
  let copied = 0
  for (const r of docRows) {
    const org = byId.get(r.parent)
    if (!org) continue
    const doc: LegacyDocument = { rowId: r.id, date: r.date, url: r.url, title: {}, status: {} }
    for (const l of locRows.filter((x) => x.parent === r.id)) {
      doc.title[l.locale] = l.title
      doc.status[l.locale] = l.status
    }
    const m = mapLegacyDocument(doc, org, taken)
    if (!m) continue
    const [{ id }] = await rows<{ id: number }>(
      db,
      sql`INSERT INTO "regulations" ("slug", "doc_type", "status", "issuer_id", "adopted_at", "published_at", "original_url", "legacy_key", "_status")
          VALUES (${m.slug}, ${m.docType}::"enum_regulations_doc_type", ${m.status}::"enum_regulations_doc_status", ${m.issuer}, ${m.adoptedAt}, ${m.publishedAt}, ${m.originalUrl}, ${m.legacyKey}, 'published')
          RETURNING "id"`,
    )
    // Versiya qatori ham: drafts yoqilgan kolleksiyada admin ro‘yxati va tahrir oynasi versiyalar jadvalidan o‘qiydi.
    const [{ id: vid }] = await rows<{ id: number }>(
      db,
      sql`INSERT INTO "_regulations_v" ("parent_id", "version_slug", "version_doc_type", "version_status", "version_issuer_id", "version_adopted_at", "version_published_at", "version_original_url", "version_legacy_key", "version_updated_at", "version_created_at", "version__status", "latest")
          VALUES (${id}, ${m.slug}, ${m.docType}::"enum__regulations_v_version_doc_type", ${m.status}::"enum_regulations_doc_status", ${m.issuer}, ${m.adoptedAt}, ${m.publishedAt}, ${m.originalUrl}, ${m.legacyKey}, now(), now(), 'published', true)
          RETURNING "id"`,
    )
    const locales = new Set([...Object.keys(m.title), ...Object.keys(m.statusText)]) as Set<Locale>
    for (const l of locales) {
      await db.execute(
        sql`INSERT INTO "regulations_locales" ("title", "status_text", "_locale", "_parent_id") VALUES (${m.title[l] ?? null}, ${m.statusText[l] ?? null}, ${l}::"_locales", ${id})`,
      )
      await db.execute(
        sql`INSERT INTO "_regulations_v_locales" ("version_title", "version_status_text", "_locale", "_parent_id") VALUES (${m.title[l] ?? null}, ${m.statusText[l] ?? null}, ${l}::"_locales", ${vid})`,
      )
    }
    for (const [i, orgId] of m.affectedEntities.entries()) {
      await db.execute(sql`INSERT INTO "regulations_rels" ("order", "parent_id", "path", "organizations_id") VALUES (${i + 1}, ${id}, 'affectedEntities', ${orgId})`)
      await db.execute(sql`INSERT INTO "_regulations_v_rels" ("order", "parent_id", "path", "organizations_id") VALUES (${i + 1}, ${vid}, 'version.affectedEntities', ${orgId})`)
    }
    copied++
  }
  return copied
}

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_regulations_doc_type" AS ENUM('law', 'decree', 'resolution', 'regulation', 'instruction', 'letter', 'report', 'internal', 'other');
  CREATE TYPE "public"."enum_regulations_doc_status" AS ENUM('draft-project', 'adopted', 'in-force', 'amended', 'repealed', 'unknown');
  CREATE TYPE "public"."enum_regulations_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__regulations_v_version_doc_type" AS ENUM('law', 'decree', 'resolution', 'regulation', 'instruction', 'letter', 'report', 'internal', 'other');
  CREATE TYPE "public"."enum__regulations_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__regulations_v_published_locale" AS ENUM('uz', 'ru', 'en');
  CREATE TABLE "regulations_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar
  );
  
  CREATE TABLE "regulations_sections_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "regulations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"doc_type" "enum_regulations_doc_type" DEFAULT 'other',
  	"status" "enum_regulations_doc_status" DEFAULT 'unknown',
  	"official_id" varchar,
  	"issuer_id" integer,
  	"adopted_at" timestamp(3) with time zone,
  	"published_at" timestamp(3) with time zone,
  	"effective_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone,
  	"original_url" varchar,
  	"source_ref_id" integer,
  	"legacy_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_regulations_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "regulations_locales" (
  	"title" varchar,
  	"type_text" varchar,
  	"status_text" varchar,
  	"summary" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "regulations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"organizations_id" integer,
  	"articles_id" integer,
  	"topics_id" integer,
  	"regulations_id" integer
  );
  
  CREATE TABLE "_regulations_v_version_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_regulations_v_version_sections_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_regulations_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_doc_type" "enum__regulations_v_version_doc_type" DEFAULT 'other',
  	"version_status" "enum_regulations_doc_status" DEFAULT 'unknown',
  	"version_official_id" varchar,
  	"version_issuer_id" integer,
  	"version_adopted_at" timestamp(3) with time zone,
  	"version_published_at" timestamp(3) with time zone,
  	"version_effective_at" timestamp(3) with time zone,
  	"version_expires_at" timestamp(3) with time zone,
  	"version_original_url" varchar,
  	"version_source_ref_id" integer,
  	"version_legacy_key" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__regulations_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__regulations_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_regulations_v_locales" (
  	"version_title" varchar,
  	"version_type_text" varchar,
  	"version_status_text" varchar,
  	"version_summary" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_regulations_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"organizations_id" integer,
  	"articles_id" integer,
  	"topics_id" integer,
  	"regulations_id" integer
  );
  
  ALTER TABLE "articles_rels" ADD COLUMN "regulations_id" integer;
  ALTER TABLE "_articles_v_rels" ADD COLUMN "regulations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "regulations_id" integer;
  ALTER TABLE "regulations_sections" ADD CONSTRAINT "regulations_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations_sections_locales" ADD CONSTRAINT "regulations_sections_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."regulations_sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations" ADD CONSTRAINT "regulations_issuer_id_organizations_id_fk" FOREIGN KEY ("issuer_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "regulations" ADD CONSTRAINT "regulations_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "regulations_locales" ADD CONSTRAINT "regulations_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations_rels" ADD CONSTRAINT "regulations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations_rels" ADD CONSTRAINT "regulations_rels_organizations_fk" FOREIGN KEY ("organizations_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations_rels" ADD CONSTRAINT "regulations_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations_rels" ADD CONSTRAINT "regulations_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "regulations_rels" ADD CONSTRAINT "regulations_rels_regulations_fk" FOREIGN KEY ("regulations_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_version_sections" ADD CONSTRAINT "_regulations_v_version_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_regulations_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_version_sections_locales" ADD CONSTRAINT "_regulations_v_version_sections_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_regulations_v_version_sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v" ADD CONSTRAINT "_regulations_v_parent_id_regulations_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."regulations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_regulations_v" ADD CONSTRAINT "_regulations_v_version_issuer_id_organizations_id_fk" FOREIGN KEY ("version_issuer_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_regulations_v" ADD CONSTRAINT "_regulations_v_version_source_ref_id_sources_id_fk" FOREIGN KEY ("version_source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_regulations_v_locales" ADD CONSTRAINT "_regulations_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_regulations_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_rels" ADD CONSTRAINT "_regulations_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_regulations_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_rels" ADD CONSTRAINT "_regulations_v_rels_organizations_fk" FOREIGN KEY ("organizations_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_rels" ADD CONSTRAINT "_regulations_v_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_rels" ADD CONSTRAINT "_regulations_v_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_regulations_v_rels" ADD CONSTRAINT "_regulations_v_rels_regulations_fk" FOREIGN KEY ("regulations_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "regulations_sections_order_idx" ON "regulations_sections" USING btree ("_order");
  CREATE INDEX "regulations_sections_parent_id_idx" ON "regulations_sections" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "regulations_sections_locales_locale_parent_id_unique" ON "regulations_sections_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "regulations_sections_locales_parent_id_idx" ON "regulations_sections_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "regulations_slug_idx" ON "regulations" USING btree ("slug");
  CREATE INDEX "regulations_issuer_idx" ON "regulations" USING btree ("issuer_id");
  CREATE INDEX "regulations_source_ref_idx" ON "regulations" USING btree ("source_ref_id");
  CREATE INDEX "regulations_legacy_key_idx" ON "regulations" USING btree ("legacy_key");
  CREATE INDEX "regulations_updated_at_idx" ON "regulations" USING btree ("updated_at");
  CREATE INDEX "regulations_created_at_idx" ON "regulations" USING btree ("created_at");
  CREATE INDEX "regulations__status_idx" ON "regulations" USING btree ("_status");
  CREATE UNIQUE INDEX "regulations_locales_locale_parent_id_unique" ON "regulations_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "regulations_locales_parent_id_idx" ON "regulations_locales" USING btree ("_parent_id");
  CREATE INDEX "regulations_rels_order_idx" ON "regulations_rels" USING btree ("order");
  CREATE INDEX "regulations_rels_parent_idx" ON "regulations_rels" USING btree ("parent_id");
  CREATE INDEX "regulations_rels_path_idx" ON "regulations_rels" USING btree ("path");
  CREATE INDEX "regulations_rels_organizations_id_idx" ON "regulations_rels" USING btree ("organizations_id");
  CREATE INDEX "regulations_rels_articles_id_idx" ON "regulations_rels" USING btree ("articles_id");
  CREATE INDEX "regulations_rels_topics_id_idx" ON "regulations_rels" USING btree ("topics_id");
  CREATE INDEX "regulations_rels_regulations_id_idx" ON "regulations_rels" USING btree ("regulations_id");
  CREATE INDEX "_regulations_v_version_sections_order_idx" ON "_regulations_v_version_sections" USING btree ("_order");
  CREATE INDEX "_regulations_v_version_sections_parent_id_idx" ON "_regulations_v_version_sections" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_regulations_v_version_sections_locales_locale_parent_id_uni" ON "_regulations_v_version_sections_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_regulations_v_version_sections_locales_parent_id_idx" ON "_regulations_v_version_sections_locales" USING btree ("_parent_id");
  CREATE INDEX "_regulations_v_parent_idx" ON "_regulations_v" USING btree ("parent_id");
  CREATE INDEX "_regulations_v_version_version_slug_idx" ON "_regulations_v" USING btree ("version_slug");
  CREATE INDEX "_regulations_v_version_version_issuer_idx" ON "_regulations_v" USING btree ("version_issuer_id");
  CREATE INDEX "_regulations_v_version_version_source_ref_idx" ON "_regulations_v" USING btree ("version_source_ref_id");
  CREATE INDEX "_regulations_v_version_version_legacy_key_idx" ON "_regulations_v" USING btree ("version_legacy_key");
  CREATE INDEX "_regulations_v_version_version_updated_at_idx" ON "_regulations_v" USING btree ("version_updated_at");
  CREATE INDEX "_regulations_v_version_version_created_at_idx" ON "_regulations_v" USING btree ("version_created_at");
  CREATE INDEX "_regulations_v_version_version__status_idx" ON "_regulations_v" USING btree ("version__status");
  CREATE INDEX "_regulations_v_created_at_idx" ON "_regulations_v" USING btree ("created_at");
  CREATE INDEX "_regulations_v_updated_at_idx" ON "_regulations_v" USING btree ("updated_at");
  CREATE INDEX "_regulations_v_snapshot_idx" ON "_regulations_v" USING btree ("snapshot");
  CREATE INDEX "_regulations_v_published_locale_idx" ON "_regulations_v" USING btree ("published_locale");
  CREATE INDEX "_regulations_v_latest_idx" ON "_regulations_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_regulations_v_locales_locale_parent_id_unique" ON "_regulations_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_regulations_v_locales_parent_id_idx" ON "_regulations_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_regulations_v_rels_order_idx" ON "_regulations_v_rels" USING btree ("order");
  CREATE INDEX "_regulations_v_rels_parent_idx" ON "_regulations_v_rels" USING btree ("parent_id");
  CREATE INDEX "_regulations_v_rels_path_idx" ON "_regulations_v_rels" USING btree ("path");
  CREATE INDEX "_regulations_v_rels_organizations_id_idx" ON "_regulations_v_rels" USING btree ("organizations_id");
  CREATE INDEX "_regulations_v_rels_articles_id_idx" ON "_regulations_v_rels" USING btree ("articles_id");
  CREATE INDEX "_regulations_v_rels_topics_id_idx" ON "_regulations_v_rels" USING btree ("topics_id");
  CREATE INDEX "_regulations_v_rels_regulations_id_idx" ON "_regulations_v_rels" USING btree ("regulations_id");
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_regulations_fk" FOREIGN KEY ("regulations_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_rels" ADD CONSTRAINT "_articles_v_rels_regulations_fk" FOREIGN KEY ("regulations_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_regulations_fk" FOREIGN KEY ("regulations_id") REFERENCES "public"."regulations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_rels_regulations_id_idx" ON "articles_rels" USING btree ("regulations_id");
  CREATE INDEX "_articles_v_rels_regulations_id_idx" ON "_articles_v_rels" USING btree ("regulations_id");
  CREATE INDEX "payload_locked_documents_rels_regulations_id_idx" ON "payload_locked_documents_rels" USING btree ("regulations_id");`)
  const copied = await copyLegacyDocuments(db)
  payload.logger.info(`kb_regs: ${copied} ta tashkilot hujjati regulations’ga ko‘chirildi (eski massiv saqlandi).`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "regulations_sections" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "regulations_sections_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "regulations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "regulations_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "regulations_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_regulations_v_version_sections" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_regulations_v_version_sections_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_regulations_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_regulations_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_regulations_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "regulations_sections" CASCADE;
  DROP TABLE "regulations_sections_locales" CASCADE;
  DROP TABLE "regulations" CASCADE;
  DROP TABLE "regulations_locales" CASCADE;
  DROP TABLE "regulations_rels" CASCADE;
  DROP TABLE "_regulations_v_version_sections" CASCADE;
  DROP TABLE "_regulations_v_version_sections_locales" CASCADE;
  DROP TABLE "_regulations_v" CASCADE;
  DROP TABLE "_regulations_v_locales" CASCADE;
  DROP TABLE "_regulations_v_rels" CASCADE;
  ALTER TABLE "articles_rels" DROP CONSTRAINT IF EXISTS "articles_rels_regulations_fk";
  
  ALTER TABLE "_articles_v_rels" DROP CONSTRAINT IF EXISTS "_articles_v_rels_regulations_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_regulations_fk";
  
  DROP INDEX IF EXISTS "articles_rels_regulations_id_idx";
  DROP INDEX IF EXISTS "_articles_v_rels_regulations_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_regulations_id_idx";
  ALTER TABLE "articles_rels" DROP COLUMN "regulations_id";
  ALTER TABLE "_articles_v_rels" DROP COLUMN "regulations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "regulations_id";
  DROP TYPE "public"."enum_regulations_doc_type";
  DROP TYPE "public"."enum_regulations_doc_status";
  DROP TYPE "public"."enum_regulations_status";
  DROP TYPE "public"."enum__regulations_v_version_doc_type";
  DROP TYPE "public"."enum__regulations_v_version_status";
  DROP TYPE "public"."enum__regulations_v_published_locale";`)
}
