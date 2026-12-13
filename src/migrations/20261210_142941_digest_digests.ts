import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_digests_live_locales" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum_digests_kind" AS ENUM('morning', 'evening');
  CREATE TYPE "public"."enum_digests_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_digests_translation_status" AS ENUM('missing', 'draft', 'review', 'ready');
  CREATE TYPE "public"."enum__digests_v_version_live_locales" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum__digests_v_version_kind" AS ENUM('morning', 'evening');
  CREATE TYPE "public"."enum__digests_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__digests_v_published_locale" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum__digests_v_version_translation_status" AS ENUM('missing', 'draft', 'review', 'ready');
  CREATE TABLE "digests_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"article_id" integer
  );
  
  CREATE TABLE "digests_items_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"context" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "digests_live_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_digests_live_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "digests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_digests_kind" DEFAULT 'morning',
  	"date" varchar,
  	"publish_exception_enabled" boolean,
  	"publish_exception_reason" varchar,
  	"readiness" jsonb,
  	"edition" varchar,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_digests_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "digests_locales" (
  	"translation_status" "enum_digests_translation_status" DEFAULT 'missing',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_digests_v_version_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"article_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_digests_v_version_items_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"context" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_digests_v_version_live_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__digests_v_version_live_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_digests_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_kind" "enum__digests_v_version_kind" DEFAULT 'morning',
  	"version_date" varchar,
  	"version_publish_exception_enabled" boolean,
  	"version_publish_exception_reason" varchar,
  	"version_readiness" jsonb,
  	"version_edition" varchar,
  	"version_published_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__digests_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__digests_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_digests_v_locales" (
  	"version_translation_status" "enum__digests_v_version_translation_status" DEFAULT 'missing',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "digests_id" integer;
  ALTER TABLE "digests_items" ADD CONSTRAINT "digests_items_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "digests_items" ADD CONSTRAINT "digests_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."digests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "digests_items_locales" ADD CONSTRAINT "digests_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."digests_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "digests_live_locales" ADD CONSTRAINT "digests_live_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."digests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "digests_locales" ADD CONSTRAINT "digests_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."digests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_digests_v_version_items" ADD CONSTRAINT "_digests_v_version_items_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_digests_v_version_items" ADD CONSTRAINT "_digests_v_version_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_digests_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_digests_v_version_items_locales" ADD CONSTRAINT "_digests_v_version_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_digests_v_version_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_digests_v_version_live_locales" ADD CONSTRAINT "_digests_v_version_live_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_digests_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_digests_v" ADD CONSTRAINT "_digests_v_parent_id_digests_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."digests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_digests_v_locales" ADD CONSTRAINT "_digests_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_digests_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "digests_items_order_idx" ON "digests_items" USING btree ("_order");
  CREATE INDEX "digests_items_parent_id_idx" ON "digests_items" USING btree ("_parent_id");
  CREATE INDEX "digests_items_article_idx" ON "digests_items" USING btree ("article_id");
  CREATE UNIQUE INDEX "digests_items_locales_locale_parent_id_unique" ON "digests_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "digests_items_locales_parent_id_idx" ON "digests_items_locales" USING btree ("_parent_id");
  CREATE INDEX "digests_live_locales_order_idx" ON "digests_live_locales" USING btree ("order");
  CREATE INDEX "digests_live_locales_parent_idx" ON "digests_live_locales" USING btree ("parent_id");
  CREATE INDEX "digests_live_locales_value_idx" ON "digests_live_locales" USING btree ("value");
  CREATE INDEX "digests_date_idx" ON "digests" USING btree ("date");
  CREATE UNIQUE INDEX "digests_edition_idx" ON "digests" USING btree ("edition");
  CREATE INDEX "digests_updated_at_idx" ON "digests" USING btree ("updated_at");
  CREATE INDEX "digests_created_at_idx" ON "digests" USING btree ("created_at");
  CREATE INDEX "digests__status_idx" ON "digests" USING btree ("_status");
  CREATE UNIQUE INDEX "digests_locales_locale_parent_id_unique" ON "digests_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "digests_locales_parent_id_idx" ON "digests_locales" USING btree ("_parent_id");
  CREATE INDEX "_digests_v_version_items_order_idx" ON "_digests_v_version_items" USING btree ("_order");
  CREATE INDEX "_digests_v_version_items_parent_id_idx" ON "_digests_v_version_items" USING btree ("_parent_id");
  CREATE INDEX "_digests_v_version_items_article_idx" ON "_digests_v_version_items" USING btree ("article_id");
  CREATE UNIQUE INDEX "_digests_v_version_items_locales_locale_parent_id_unique" ON "_digests_v_version_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_digests_v_version_items_locales_parent_id_idx" ON "_digests_v_version_items_locales" USING btree ("_parent_id");
  CREATE INDEX "_digests_v_version_live_locales_order_idx" ON "_digests_v_version_live_locales" USING btree ("order");
  CREATE INDEX "_digests_v_version_live_locales_parent_idx" ON "_digests_v_version_live_locales" USING btree ("parent_id");
  CREATE INDEX "_digests_v_version_live_locales_value_idx" ON "_digests_v_version_live_locales" USING btree ("value");
  CREATE INDEX "_digests_v_parent_idx" ON "_digests_v" USING btree ("parent_id");
  CREATE INDEX "_digests_v_version_version_date_idx" ON "_digests_v" USING btree ("version_date");
  CREATE INDEX "_digests_v_version_version_edition_idx" ON "_digests_v" USING btree ("version_edition");
  CREATE INDEX "_digests_v_version_version_updated_at_idx" ON "_digests_v" USING btree ("version_updated_at");
  CREATE INDEX "_digests_v_version_version_created_at_idx" ON "_digests_v" USING btree ("version_created_at");
  CREATE INDEX "_digests_v_version_version__status_idx" ON "_digests_v" USING btree ("version__status");
  CREATE INDEX "_digests_v_created_at_idx" ON "_digests_v" USING btree ("created_at");
  CREATE INDEX "_digests_v_updated_at_idx" ON "_digests_v" USING btree ("updated_at");
  CREATE INDEX "_digests_v_snapshot_idx" ON "_digests_v" USING btree ("snapshot");
  CREATE INDEX "_digests_v_published_locale_idx" ON "_digests_v" USING btree ("published_locale");
  CREATE INDEX "_digests_v_latest_idx" ON "_digests_v" USING btree ("latest");
  CREATE INDEX "_digests_v_autosave_idx" ON "_digests_v" USING btree ("autosave");
  CREATE UNIQUE INDEX "_digests_v_locales_locale_parent_id_unique" ON "_digests_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_digests_v_locales_parent_id_idx" ON "_digests_v_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_digests_fk" FOREIGN KEY ("digests_id") REFERENCES "public"."digests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_digests_id_idx" ON "payload_locked_documents_rels" USING btree ("digests_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "digests_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "digests_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "digests_live_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "digests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "digests_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_digests_v_version_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_digests_v_version_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_digests_v_version_live_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_digests_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_digests_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "digests_items" CASCADE;
  DROP TABLE "digests_items_locales" CASCADE;
  DROP TABLE "digests_live_locales" CASCADE;
  DROP TABLE "digests" CASCADE;
  DROP TABLE "digests_locales" CASCADE;
  DROP TABLE "_digests_v_version_items" CASCADE;
  DROP TABLE "_digests_v_version_items_locales" CASCADE;
  DROP TABLE "_digests_v_version_live_locales" CASCADE;
  DROP TABLE "_digests_v" CASCADE;
  DROP TABLE "_digests_v_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_digests_fk";
  
  DROP INDEX "payload_locked_documents_rels_digests_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "digests_id";
  DROP TYPE "public"."enum_digests_live_locales";
  DROP TYPE "public"."enum_digests_kind";
  DROP TYPE "public"."enum_digests_status";
  DROP TYPE "public"."enum_digests_translation_status";
  DROP TYPE "public"."enum__digests_v_version_live_locales";
  DROP TYPE "public"."enum__digests_v_version_kind";
  DROP TYPE "public"."enum__digests_v_version_status";
  DROP TYPE "public"."enum__digests_v_published_locale";
  DROP TYPE "public"."enum__digests_v_version_translation_status";`)
}
