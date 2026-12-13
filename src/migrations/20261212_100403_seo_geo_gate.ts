/**
 * PR 8 (gate): SEO/GEO Quality Gate — `seo-geo-audits` kolleksiyasi va Articles `editorialReview` (localized group).
 * Faqat qo‘shimcha (additive): mavjud jadval/ustunlar o‘zgarmaydi. Rollback: `down` (yangi jadval, ustunlar va enum’lar o‘chadi).
 * Eslatma: avtomatik generatsiya oldingi snapshot eskirgani uchun PR 7 dagi (allaqachon migratsiya qilingan) o‘zgarishlarni
 * ham qo‘shgan edi — ular olib tashlandi.
 */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_seo_geo_audits_locale" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum_seo_geo_audits_trigger" AS ENUM('manual', 'scheduled');
  CREATE TYPE "public"."enum_seo_geo_audits_result" AS ENUM('pass', 'blocked', 'override');
  CREATE TABLE "seo_geo_audits" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"summary" varchar,
  	"article_id" integer,
  	"locale" "enum_seo_geo_audits_locale",
  	"trigger" "enum_seo_geo_audits_trigger",
  	"result" "enum_seo_geo_audits_result" NOT NULL,
  	"auto_seo" numeric,
  	"auto_geo" numeric,
  	"editor_seo" numeric,
  	"editor_geo" numeric,
  	"editor_notes" varchar,
  	"reasons" jsonb,
  	"tasks" jsonb,
  	"user_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  ALTER TABLE "articles_locales" ADD COLUMN "editorial_review_seo_score" numeric;
  ALTER TABLE "articles_locales" ADD COLUMN "editorial_review_geo_score" numeric;
  ALTER TABLE "articles_locales" ADD COLUMN "editorial_review_notes" varchar;
  ALTER TABLE "articles_locales" ADD COLUMN "editorial_review_major_issue" boolean;
  ALTER TABLE "articles_locales" ADD COLUMN "editorial_review_reviewed_by_id" integer;
  ALTER TABLE "articles_locales" ADD COLUMN "editorial_review_reviewed_at" timestamp(3) with time zone;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_editorial_review_seo_score" numeric;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_editorial_review_geo_score" numeric;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_editorial_review_notes" varchar;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_editorial_review_major_issue" boolean;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_editorial_review_reviewed_by_id" integer;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_editorial_review_reviewed_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "seo_geo_audits_id" integer;
  ALTER TABLE "seo_geo_audits" ADD CONSTRAINT "seo_geo_audits_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seo_geo_audits" ADD CONSTRAINT "seo_geo_audits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "seo_geo_audits_article_idx" ON "seo_geo_audits" USING btree ("article_id");
  CREATE INDEX "seo_geo_audits_result_idx" ON "seo_geo_audits" USING btree ("result");
  CREATE INDEX "seo_geo_audits_user_idx" ON "seo_geo_audits" USING btree ("user_id");
  CREATE INDEX "seo_geo_audits_updated_at_idx" ON "seo_geo_audits" USING btree ("updated_at");
  CREATE INDEX "seo_geo_audits_created_at_idx" ON "seo_geo_audits" USING btree ("created_at");
  ALTER TABLE "articles_locales" ADD CONSTRAINT "articles_locales_editorial_review_reviewed_by_id_users_id_fk" FOREIGN KEY ("editorial_review_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v_locales" ADD CONSTRAINT "_articles_v_locales_version_editorial_review_review_61a1ad3b_fk" FOREIGN KEY ("version_editorial_review_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seo_geo_audits_fk" FOREIGN KEY ("seo_geo_audits_id") REFERENCES "public"."seo_geo_audits"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_editorial_review_editorial_review_reviewed_by_idx" ON "articles_locales" USING btree ("editorial_review_reviewed_by_id");
  CREATE INDEX "_articles_v_version_editorial_review_version_editorial_r_idx" ON "_articles_v_locales" USING btree ("version_editorial_review_reviewed_by_id");
  CREATE INDEX "payload_locked_documents_rels_seo_geo_audits_id_idx" ON "payload_locked_documents_rels" USING btree ("seo_geo_audits_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "seo_geo_audits" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "seo_geo_audits" CASCADE;
  ALTER TABLE "articles_locales" DROP CONSTRAINT "articles_locales_editorial_review_reviewed_by_id_users_id_fk";
  ALTER TABLE "_articles_v_locales" DROP CONSTRAINT "_articles_v_locales_version_editorial_review_review_61a1ad3b_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_seo_geo_audits_fk";
  DROP INDEX "articles_editorial_review_editorial_review_reviewed_by_idx";
  DROP INDEX "_articles_v_version_editorial_review_version_editorial_r_idx";
  DROP INDEX "payload_locked_documents_rels_seo_geo_audits_id_idx";
  ALTER TABLE "articles_locales" DROP COLUMN "editorial_review_seo_score";
  ALTER TABLE "articles_locales" DROP COLUMN "editorial_review_geo_score";
  ALTER TABLE "articles_locales" DROP COLUMN "editorial_review_notes";
  ALTER TABLE "articles_locales" DROP COLUMN "editorial_review_major_issue";
  ALTER TABLE "articles_locales" DROP COLUMN "editorial_review_reviewed_by_id";
  ALTER TABLE "articles_locales" DROP COLUMN "editorial_review_reviewed_at";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_editorial_review_seo_score";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_editorial_review_geo_score";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_editorial_review_notes";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_editorial_review_major_issue";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_editorial_review_reviewed_by_id";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_editorial_review_reviewed_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "seo_geo_audits_id";
  DROP TYPE "public"."enum_seo_geo_audits_locale";
  DROP TYPE "public"."enum_seo_geo_audits_trigger";
  DROP TYPE "public"."enum_seo_geo_audits_result";`)
}
