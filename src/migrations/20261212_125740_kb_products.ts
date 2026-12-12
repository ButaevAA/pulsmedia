import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { copyLegacyProducts } from '../lib/products-migrate'

/**
 * PLAN.md 12.3 PR 9: `financial-products` kolleksiyasi (shartlar tarixi, draft/nashr) + destruktiv bo‘lmagan ko‘chirish:
 * Organizations.products[] qatorlari yangi kolleksiyaga nusxalanadi, eski massiv o‘zgarmaydi.
 * Rollback (down): yangi jadvallar o‘chiriladi; eski massiv joyida bo‘lgani uchun ma’lumot yo‘qolmaydi
 * (faqat kolleksiyada keyin kiritilgan yangi mahsulotlar va shartlar yo‘qoladi — down’dan oldin eksport qiling).
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_financial_products_currency" AS ENUM('UZS', 'USD', 'EUR', 'RUB', 'GBP', 'CNY', 'KZT');
  CREATE TYPE "public"."enum_financial_products_terms_currency" AS ENUM('UZS', 'USD', 'EUR', 'RUB', 'GBP', 'CNY', 'KZT');
  CREATE TYPE "public"."enum_financial_products_product_type" AS ENUM('deposit', 'loan', 'mortgage', 'card', 'account', 'transfer', 'payment', 'bnpl', 'islamic', 'other');
  CREATE TYPE "public"."enum_financial_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__financial_products_v_version_currency" AS ENUM('UZS', 'USD', 'EUR', 'RUB', 'GBP', 'CNY', 'KZT');
  CREATE TYPE "public"."enum__financial_products_v_version_terms_currency" AS ENUM('UZS', 'USD', 'EUR', 'RUB', 'GBP', 'CNY', 'KZT');
  CREATE TYPE "public"."enum__financial_products_v_version_product_type" AS ENUM('deposit', 'loan', 'mortgage', 'card', 'account', 'transfer', 'payment', 'bnpl', 'islamic', 'other');
  CREATE TYPE "public"."enum__financial_products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__financial_products_v_published_locale" AS ENUM('uz', 'ru', 'en');
  CREATE TABLE "financial_products_currency" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_financial_products_currency",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "financial_products_terms" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" numeric,
  	"currency" "enum_financial_products_terms_currency",
  	"effective_from" timestamp(3) with time zone,
  	"effective_to" timestamp(3) with time zone,
  	"verified_at" timestamp(3) with time zone,
  	"source_ref_id" integer
  );
  
  CREATE TABLE "financial_products_terms_locales" (
  	"label" varchar,
  	"unit" varchar,
  	"value_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "financial_products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"provider_id" integer,
  	"product_type" "enum_financial_products_product_type",
  	"official_url" varchar,
  	"article_id" integer,
  	"legacy_ref" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_financial_products_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "financial_products_locales" (
  	"name" varchar,
  	"category_label" varchar,
  	"description" varchar,
  	"eligibility" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "financial_products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer,
  	"topics_id" integer
  );
  
  CREATE TABLE "_financial_products_v_version_currency" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__financial_products_v_version_currency",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_financial_products_v_version_terms" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" numeric,
  	"currency" "enum__financial_products_v_version_terms_currency",
  	"effective_from" timestamp(3) with time zone,
  	"effective_to" timestamp(3) with time zone,
  	"verified_at" timestamp(3) with time zone,
  	"source_ref_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_financial_products_v_version_terms_locales" (
  	"label" varchar,
  	"unit" varchar,
  	"value_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_financial_products_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_provider_id" integer,
  	"version_product_type" "enum__financial_products_v_version_product_type",
  	"version_official_url" varchar,
  	"version_article_id" integer,
  	"version_legacy_ref" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__financial_products_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__financial_products_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_financial_products_v_locales" (
  	"version_name" varchar,
  	"version_category_label" varchar,
  	"version_description" varchar,
  	"version_eligibility" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_financial_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer,
  	"topics_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "financial_products_id" integer;
  ALTER TABLE "financial_products_currency" ADD CONSTRAINT "financial_products_currency_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."financial_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_products_terms" ADD CONSTRAINT "financial_products_terms_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "financial_products_terms" ADD CONSTRAINT "financial_products_terms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."financial_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_products_terms_locales" ADD CONSTRAINT "financial_products_terms_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."financial_products_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_products" ADD CONSTRAINT "financial_products_provider_id_organizations_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "financial_products" ADD CONSTRAINT "financial_products_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "financial_products_locales" ADD CONSTRAINT "financial_products_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."financial_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_products_rels" ADD CONSTRAINT "financial_products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."financial_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_products_rels" ADD CONSTRAINT "financial_products_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_products_rels" ADD CONSTRAINT "financial_products_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v_version_currency" ADD CONSTRAINT "_financial_products_v_version_currency_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_financial_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v_version_terms" ADD CONSTRAINT "_financial_products_v_version_terms_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_financial_products_v_version_terms" ADD CONSTRAINT "_financial_products_v_version_terms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_financial_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v_version_terms_locales" ADD CONSTRAINT "_financial_products_v_version_terms_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_financial_products_v_version_terms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v" ADD CONSTRAINT "_financial_products_v_parent_id_financial_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."financial_products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_financial_products_v" ADD CONSTRAINT "_financial_products_v_version_provider_id_organizations_id_fk" FOREIGN KEY ("version_provider_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_financial_products_v" ADD CONSTRAINT "_financial_products_v_version_article_id_articles_id_fk" FOREIGN KEY ("version_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_financial_products_v_locales" ADD CONSTRAINT "_financial_products_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_financial_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v_rels" ADD CONSTRAINT "_financial_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_financial_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v_rels" ADD CONSTRAINT "_financial_products_v_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_products_v_rels" ADD CONSTRAINT "_financial_products_v_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "financial_products_currency_order_idx" ON "financial_products_currency" USING btree ("order");
  CREATE INDEX "financial_products_currency_parent_idx" ON "financial_products_currency" USING btree ("parent_id");
  CREATE INDEX "financial_products_terms_order_idx" ON "financial_products_terms" USING btree ("_order");
  CREATE INDEX "financial_products_terms_parent_id_idx" ON "financial_products_terms" USING btree ("_parent_id");
  CREATE INDEX "financial_products_terms_source_ref_idx" ON "financial_products_terms" USING btree ("source_ref_id");
  CREATE UNIQUE INDEX "financial_products_terms_locales_locale_parent_id_unique" ON "financial_products_terms_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "financial_products_terms_locales_parent_id_idx" ON "financial_products_terms_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "financial_products_slug_idx" ON "financial_products" USING btree ("slug");
  CREATE INDEX "financial_products_provider_idx" ON "financial_products" USING btree ("provider_id");
  CREATE INDEX "financial_products_article_idx" ON "financial_products" USING btree ("article_id");
  CREATE INDEX "financial_products_legacy_ref_idx" ON "financial_products" USING btree ("legacy_ref");
  CREATE INDEX "financial_products_updated_at_idx" ON "financial_products" USING btree ("updated_at");
  CREATE INDEX "financial_products_created_at_idx" ON "financial_products" USING btree ("created_at");
  CREATE INDEX "financial_products__status_idx" ON "financial_products" USING btree ("_status");
  CREATE UNIQUE INDEX "financial_products_locales_locale_parent_id_unique" ON "financial_products_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "financial_products_locales_parent_id_idx" ON "financial_products_locales" USING btree ("_parent_id");
  CREATE INDEX "financial_products_rels_order_idx" ON "financial_products_rels" USING btree ("order");
  CREATE INDEX "financial_products_rels_parent_idx" ON "financial_products_rels" USING btree ("parent_id");
  CREATE INDEX "financial_products_rels_path_idx" ON "financial_products_rels" USING btree ("path");
  CREATE INDEX "financial_products_rels_articles_id_idx" ON "financial_products_rels" USING btree ("articles_id");
  CREATE INDEX "financial_products_rels_topics_id_idx" ON "financial_products_rels" USING btree ("topics_id");
  CREATE INDEX "_financial_products_v_version_currency_order_idx" ON "_financial_products_v_version_currency" USING btree ("order");
  CREATE INDEX "_financial_products_v_version_currency_parent_idx" ON "_financial_products_v_version_currency" USING btree ("parent_id");
  CREATE INDEX "_financial_products_v_version_terms_order_idx" ON "_financial_products_v_version_terms" USING btree ("_order");
  CREATE INDEX "_financial_products_v_version_terms_parent_id_idx" ON "_financial_products_v_version_terms" USING btree ("_parent_id");
  CREATE INDEX "_financial_products_v_version_terms_source_ref_idx" ON "_financial_products_v_version_terms" USING btree ("source_ref_id");
  CREATE UNIQUE INDEX "_financial_products_v_version_terms_locales_locale_parent_id" ON "_financial_products_v_version_terms_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_financial_products_v_version_terms_locales_parent_id_idx" ON "_financial_products_v_version_terms_locales" USING btree ("_parent_id");
  CREATE INDEX "_financial_products_v_parent_idx" ON "_financial_products_v" USING btree ("parent_id");
  CREATE INDEX "_financial_products_v_version_version_slug_idx" ON "_financial_products_v" USING btree ("version_slug");
  CREATE INDEX "_financial_products_v_version_version_provider_idx" ON "_financial_products_v" USING btree ("version_provider_id");
  CREATE INDEX "_financial_products_v_version_version_article_idx" ON "_financial_products_v" USING btree ("version_article_id");
  CREATE INDEX "_financial_products_v_version_version_legacy_ref_idx" ON "_financial_products_v" USING btree ("version_legacy_ref");
  CREATE INDEX "_financial_products_v_version_version_updated_at_idx" ON "_financial_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_financial_products_v_version_version_created_at_idx" ON "_financial_products_v" USING btree ("version_created_at");
  CREATE INDEX "_financial_products_v_version_version__status_idx" ON "_financial_products_v" USING btree ("version__status");
  CREATE INDEX "_financial_products_v_created_at_idx" ON "_financial_products_v" USING btree ("created_at");
  CREATE INDEX "_financial_products_v_updated_at_idx" ON "_financial_products_v" USING btree ("updated_at");
  CREATE INDEX "_financial_products_v_snapshot_idx" ON "_financial_products_v" USING btree ("snapshot");
  CREATE INDEX "_financial_products_v_published_locale_idx" ON "_financial_products_v" USING btree ("published_locale");
  CREATE INDEX "_financial_products_v_latest_idx" ON "_financial_products_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_financial_products_v_locales_locale_parent_id_unique" ON "_financial_products_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_financial_products_v_locales_parent_id_idx" ON "_financial_products_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_financial_products_v_rels_order_idx" ON "_financial_products_v_rels" USING btree ("order");
  CREATE INDEX "_financial_products_v_rels_parent_idx" ON "_financial_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_financial_products_v_rels_path_idx" ON "_financial_products_v_rels" USING btree ("path");
  CREATE INDEX "_financial_products_v_rels_articles_id_idx" ON "_financial_products_v_rels" USING btree ("articles_id");
  CREATE INDEX "_financial_products_v_rels_topics_id_idx" ON "_financial_products_v_rels" USING btree ("topics_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_financial_products_fk" FOREIGN KEY ("financial_products_id") REFERENCES "public"."financial_products"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_financial_products_id_idx" ON "payload_locked_documents_rels" USING btree ("financial_products_id");`)

  const copied = await copyLegacyProducts(payload, req)
  payload.logger.info(`kb_products: ${copied} ta mahsulot Organizations.products[] dan ko‘chirildi (eski massiv saqlandi).`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "financial_products_currency" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_products_terms" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_products_terms_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_products" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_products_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_products_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_products_v_version_currency" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_products_v_version_terms" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_products_v_version_terms_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_products_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_products_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_products_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "financial_products_currency" CASCADE;
  DROP TABLE "financial_products_terms" CASCADE;
  DROP TABLE "financial_products_terms_locales" CASCADE;
  DROP TABLE "financial_products" CASCADE;
  DROP TABLE "financial_products_locales" CASCADE;
  DROP TABLE "financial_products_rels" CASCADE;
  DROP TABLE "_financial_products_v_version_currency" CASCADE;
  DROP TABLE "_financial_products_v_version_terms" CASCADE;
  DROP TABLE "_financial_products_v_version_terms_locales" CASCADE;
  DROP TABLE "_financial_products_v" CASCADE;
  DROP TABLE "_financial_products_v_locales" CASCADE;
  DROP TABLE "_financial_products_v_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_financial_products_fk";
  
  DROP INDEX IF EXISTS "payload_locked_documents_rels_financial_products_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "financial_products_id";
  DROP TYPE "public"."enum_financial_products_currency";
  DROP TYPE "public"."enum_financial_products_terms_currency";
  DROP TYPE "public"."enum_financial_products_product_type";
  DROP TYPE "public"."enum_financial_products_status";
  DROP TYPE "public"."enum__financial_products_v_version_currency";
  DROP TYPE "public"."enum__financial_products_v_version_terms_currency";
  DROP TYPE "public"."enum__financial_products_v_version_product_type";
  DROP TYPE "public"."enum__financial_products_v_version_status";
  DROP TYPE "public"."enum__financial_products_v_published_locale";`)
}
