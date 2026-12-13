import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_glossary_terms_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__glossary_terms_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__glossary_terms_v_published_locale" AS ENUM('uz', 'ru', 'en');
  ALTER TYPE "public"."enum_articles_format" ADD VALUE 'research';
  ALTER TYPE "public"."enum__articles_v_version_format" ADD VALUE 'research';
  CREATE TABLE "authors_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer
  );
  
  CREATE TABLE "glossary_terms_aliases" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "glossary_terms" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_glossary_terms_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "glossary_terms_locales" (
  	"term" varchar,
  	"slug" varchar,
  	"short_definition" varchar,
  	"explanation" jsonb,
  	"example" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "glossary_terms_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"topics_id" integer,
  	"articles_id" integer,
  	"glossary_terms_id" integer,
  	"sources_id" integer
  );
  
  CREATE TABLE "_glossary_terms_v_version_aliases" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_glossary_terms_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__glossary_terms_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__glossary_terms_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_glossary_terms_v_locales" (
  	"version_term" varchar,
  	"version_slug" varchar,
  	"version_short_definition" varchar,
  	"version_explanation" jsonb,
  	"version_example" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_glossary_terms_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"topics_id" integer,
  	"articles_id" integer,
  	"glossary_terms_id" integer,
  	"sources_id" integer
  );
  
  CREATE TABLE "info_pages_policy_paragraphs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "info_pages_policy_paragraphs_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "info_pages_contact_paragraphs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "info_pages_contact_paragraphs_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "info_pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "info_pages_locales" (
  	"policy_title" varchar,
  	"policy_lead" varchar,
  	"policy_seo_title" varchar,
  	"policy_seo_description" varchar,
  	"corrections_title" varchar,
  	"corrections_lead" varchar,
  	"corrections_item_label" varchar,
  	"corrections_empty_text" varchar,
  	"corrections_seo_title" varchar,
  	"corrections_seo_description" varchar,
  	"contact_title" varchar,
  	"contact_lead" varchar,
  	"contact_seo_title" varchar,
  	"contact_seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "articles" ADD COLUMN "period" varchar;
  ALTER TABLE "articles_locales" ADD COLUMN "methodology" varchar;
  ALTER TABLE "articles_locales" ADD COLUMN "limitations" varchar;
  ALTER TABLE "articles_rels" ADD COLUMN "datasets_id" integer;
  ALTER TABLE "_articles_v" ADD COLUMN "version_period" varchar;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_methodology" varchar;
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_limitations" varchar;
  ALTER TABLE "_articles_v_rels" ADD COLUMN "datasets_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "glossary_terms_id" integer;
  ALTER TABLE "authors_rels" ADD CONSTRAINT "authors_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."authors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "authors_rels" ADD CONSTRAINT "authors_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_aliases" ADD CONSTRAINT "glossary_terms_aliases_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."glossary_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_locales" ADD CONSTRAINT "glossary_terms_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."glossary_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_rels" ADD CONSTRAINT "glossary_terms_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."glossary_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_rels" ADD CONSTRAINT "glossary_terms_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_rels" ADD CONSTRAINT "glossary_terms_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_rels" ADD CONSTRAINT "glossary_terms_rels_glossary_terms_fk" FOREIGN KEY ("glossary_terms_id") REFERENCES "public"."glossary_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "glossary_terms_rels" ADD CONSTRAINT "glossary_terms_rels_sources_fk" FOREIGN KEY ("sources_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_version_aliases" ADD CONSTRAINT "_glossary_terms_v_version_aliases_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_glossary_terms_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v" ADD CONSTRAINT "_glossary_terms_v_parent_id_glossary_terms_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."glossary_terms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_locales" ADD CONSTRAINT "_glossary_terms_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_glossary_terms_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_rels" ADD CONSTRAINT "_glossary_terms_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_glossary_terms_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_rels" ADD CONSTRAINT "_glossary_terms_v_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_rels" ADD CONSTRAINT "_glossary_terms_v_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_rels" ADD CONSTRAINT "_glossary_terms_v_rels_glossary_terms_fk" FOREIGN KEY ("glossary_terms_id") REFERENCES "public"."glossary_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_glossary_terms_v_rels" ADD CONSTRAINT "_glossary_terms_v_rels_sources_fk" FOREIGN KEY ("sources_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_pages_policy_paragraphs" ADD CONSTRAINT "info_pages_policy_paragraphs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_pages_policy_paragraphs_locales" ADD CONSTRAINT "info_pages_policy_paragraphs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info_pages_policy_paragraphs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_pages_contact_paragraphs" ADD CONSTRAINT "info_pages_contact_paragraphs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_pages_contact_paragraphs_locales" ADD CONSTRAINT "info_pages_contact_paragraphs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info_pages_contact_paragraphs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "info_pages_locales" ADD CONSTRAINT "info_pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."info_pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "authors_rels_order_idx" ON "authors_rels" USING btree ("order");
  CREATE INDEX "authors_rels_parent_idx" ON "authors_rels" USING btree ("parent_id");
  CREATE INDEX "authors_rels_path_idx" ON "authors_rels" USING btree ("path");
  CREATE INDEX "authors_rels_articles_id_idx" ON "authors_rels" USING btree ("articles_id");
  CREATE INDEX "glossary_terms_aliases_order_idx" ON "glossary_terms_aliases" USING btree ("_order");
  CREATE INDEX "glossary_terms_aliases_parent_id_idx" ON "glossary_terms_aliases" USING btree ("_parent_id");
  CREATE INDEX "glossary_terms_updated_at_idx" ON "glossary_terms" USING btree ("updated_at");
  CREATE INDEX "glossary_terms_created_at_idx" ON "glossary_terms" USING btree ("created_at");
  CREATE INDEX "glossary_terms__status_idx" ON "glossary_terms" USING btree ("_status");
  CREATE INDEX "glossary_terms_slug_idx" ON "glossary_terms_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "glossary_terms_locales_locale_parent_id_unique" ON "glossary_terms_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "glossary_terms_locales_parent_id_idx" ON "glossary_terms_locales" USING btree ("_parent_id");
  CREATE INDEX "glossary_terms_rels_order_idx" ON "glossary_terms_rels" USING btree ("order");
  CREATE INDEX "glossary_terms_rels_parent_idx" ON "glossary_terms_rels" USING btree ("parent_id");
  CREATE INDEX "glossary_terms_rels_path_idx" ON "glossary_terms_rels" USING btree ("path");
  CREATE INDEX "glossary_terms_rels_topics_id_idx" ON "glossary_terms_rels" USING btree ("topics_id");
  CREATE INDEX "glossary_terms_rels_articles_id_idx" ON "glossary_terms_rels" USING btree ("articles_id");
  CREATE INDEX "glossary_terms_rels_glossary_terms_id_idx" ON "glossary_terms_rels" USING btree ("glossary_terms_id");
  CREATE INDEX "glossary_terms_rels_sources_id_idx" ON "glossary_terms_rels" USING btree ("sources_id");
  CREATE INDEX "_glossary_terms_v_version_aliases_order_idx" ON "_glossary_terms_v_version_aliases" USING btree ("_order");
  CREATE INDEX "_glossary_terms_v_version_aliases_parent_id_idx" ON "_glossary_terms_v_version_aliases" USING btree ("_parent_id");
  CREATE INDEX "_glossary_terms_v_parent_idx" ON "_glossary_terms_v" USING btree ("parent_id");
  CREATE INDEX "_glossary_terms_v_version_version_updated_at_idx" ON "_glossary_terms_v" USING btree ("version_updated_at");
  CREATE INDEX "_glossary_terms_v_version_version_created_at_idx" ON "_glossary_terms_v" USING btree ("version_created_at");
  CREATE INDEX "_glossary_terms_v_version_version__status_idx" ON "_glossary_terms_v" USING btree ("version__status");
  CREATE INDEX "_glossary_terms_v_created_at_idx" ON "_glossary_terms_v" USING btree ("created_at");
  CREATE INDEX "_glossary_terms_v_updated_at_idx" ON "_glossary_terms_v" USING btree ("updated_at");
  CREATE INDEX "_glossary_terms_v_snapshot_idx" ON "_glossary_terms_v" USING btree ("snapshot");
  CREATE INDEX "_glossary_terms_v_published_locale_idx" ON "_glossary_terms_v" USING btree ("published_locale");
  CREATE INDEX "_glossary_terms_v_latest_idx" ON "_glossary_terms_v" USING btree ("latest");
  CREATE INDEX "_glossary_terms_v_version_version_slug_idx" ON "_glossary_terms_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_glossary_terms_v_locales_locale_parent_id_unique" ON "_glossary_terms_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_glossary_terms_v_locales_parent_id_idx" ON "_glossary_terms_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_glossary_terms_v_rels_order_idx" ON "_glossary_terms_v_rels" USING btree ("order");
  CREATE INDEX "_glossary_terms_v_rels_parent_idx" ON "_glossary_terms_v_rels" USING btree ("parent_id");
  CREATE INDEX "_glossary_terms_v_rels_path_idx" ON "_glossary_terms_v_rels" USING btree ("path");
  CREATE INDEX "_glossary_terms_v_rels_topics_id_idx" ON "_glossary_terms_v_rels" USING btree ("topics_id");
  CREATE INDEX "_glossary_terms_v_rels_articles_id_idx" ON "_glossary_terms_v_rels" USING btree ("articles_id");
  CREATE INDEX "_glossary_terms_v_rels_glossary_terms_id_idx" ON "_glossary_terms_v_rels" USING btree ("glossary_terms_id");
  CREATE INDEX "_glossary_terms_v_rels_sources_id_idx" ON "_glossary_terms_v_rels" USING btree ("sources_id");
  CREATE INDEX "info_pages_policy_paragraphs_order_idx" ON "info_pages_policy_paragraphs" USING btree ("_order");
  CREATE INDEX "info_pages_policy_paragraphs_parent_id_idx" ON "info_pages_policy_paragraphs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "info_pages_policy_paragraphs_locales_locale_parent_id_unique" ON "info_pages_policy_paragraphs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "info_pages_policy_paragraphs_locales_parent_id_idx" ON "info_pages_policy_paragraphs_locales" USING btree ("_parent_id");
  CREATE INDEX "info_pages_contact_paragraphs_order_idx" ON "info_pages_contact_paragraphs" USING btree ("_order");
  CREATE INDEX "info_pages_contact_paragraphs_parent_id_idx" ON "info_pages_contact_paragraphs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "info_pages_contact_paragraphs_locales_locale_parent_id_uniqu" ON "info_pages_contact_paragraphs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "info_pages_contact_paragraphs_locales_parent_id_idx" ON "info_pages_contact_paragraphs_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "info_pages_locales_locale_parent_id_unique" ON "info_pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "info_pages_locales_parent_id_idx" ON "info_pages_locales" USING btree ("_parent_id");
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_datasets_fk" FOREIGN KEY ("datasets_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_rels" ADD CONSTRAINT "_articles_v_rels_datasets_fk" FOREIGN KEY ("datasets_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_glossary_terms_fk" FOREIGN KEY ("glossary_terms_id") REFERENCES "public"."glossary_terms"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_rels_datasets_id_idx" ON "articles_rels" USING btree ("datasets_id");
  CREATE INDEX "_articles_v_rels_datasets_id_idx" ON "_articles_v_rels" USING btree ("datasets_id");
  CREATE INDEX "payload_locked_documents_rels_glossary_terms_id_idx" ON "payload_locked_documents_rels" USING btree ("glossary_terms_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "authors_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "glossary_terms_aliases" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "glossary_terms" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "glossary_terms_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "glossary_terms_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_glossary_terms_v_version_aliases" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_glossary_terms_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_glossary_terms_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_glossary_terms_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "info_pages_policy_paragraphs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "info_pages_policy_paragraphs_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "info_pages_contact_paragraphs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "info_pages_contact_paragraphs_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "info_pages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "info_pages_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "authors_rels" CASCADE;
  DROP TABLE "glossary_terms_aliases" CASCADE;
  DROP TABLE "glossary_terms" CASCADE;
  DROP TABLE "glossary_terms_locales" CASCADE;
  DROP TABLE "glossary_terms_rels" CASCADE;
  DROP TABLE "_glossary_terms_v_version_aliases" CASCADE;
  DROP TABLE "_glossary_terms_v" CASCADE;
  DROP TABLE "_glossary_terms_v_locales" CASCADE;
  DROP TABLE "_glossary_terms_v_rels" CASCADE;
  DROP TABLE "info_pages_policy_paragraphs" CASCADE;
  DROP TABLE "info_pages_policy_paragraphs_locales" CASCADE;
  DROP TABLE "info_pages_contact_paragraphs" CASCADE;
  DROP TABLE "info_pages_contact_paragraphs_locales" CASCADE;
  DROP TABLE "info_pages" CASCADE;
  DROP TABLE "info_pages_locales" CASCADE;
  ALTER TABLE "articles_rels" DROP CONSTRAINT "articles_rels_datasets_fk";
  
  ALTER TABLE "_articles_v_rels" DROP CONSTRAINT "_articles_v_rels_datasets_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_glossary_terms_fk";
  
  ALTER TABLE "articles" ALTER COLUMN "format" SET DATA TYPE text;
  DROP TYPE "public"."enum_articles_format";
  CREATE TYPE "public"."enum_articles_format" AS ENUM('news', 'digest', 'analysis', 'opinion', 'numbers', 'explainer', 'review', 'case', 'interview', 'update');
  ALTER TABLE "articles" ALTER COLUMN "format" SET DATA TYPE "public"."enum_articles_format" USING "format"::"public"."enum_articles_format";
  ALTER TABLE "_articles_v" ALTER COLUMN "version_format" SET DATA TYPE text;
  DROP TYPE "public"."enum__articles_v_version_format";
  CREATE TYPE "public"."enum__articles_v_version_format" AS ENUM('news', 'digest', 'analysis', 'opinion', 'numbers', 'explainer', 'review', 'case', 'interview', 'update');
  ALTER TABLE "_articles_v" ALTER COLUMN "version_format" SET DATA TYPE "public"."enum__articles_v_version_format" USING "version_format"::"public"."enum__articles_v_version_format";
  DROP INDEX "articles_rels_datasets_id_idx";
  DROP INDEX "_articles_v_rels_datasets_id_idx";
  DROP INDEX "payload_locked_documents_rels_glossary_terms_id_idx";
  ALTER TABLE "articles" DROP COLUMN "period";
  ALTER TABLE "articles_locales" DROP COLUMN "methodology";
  ALTER TABLE "articles_locales" DROP COLUMN "limitations";
  ALTER TABLE "articles_rels" DROP COLUMN "datasets_id";
  ALTER TABLE "_articles_v" DROP COLUMN "version_period";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_methodology";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_limitations";
  ALTER TABLE "_articles_v_rels" DROP COLUMN "datasets_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "glossary_terms_id";
  DROP TYPE "public"."enum_glossary_terms_status";
  DROP TYPE "public"."enum__glossary_terms_v_version_status";
  DROP TYPE "public"."enum__glossary_terms_v_published_locale";`)
}
