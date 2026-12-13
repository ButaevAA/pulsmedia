import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_datasets_period_type" AS ENUM('year', 'quarter', 'month');
  CREATE TABLE "datasets_periods" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "datasets_series" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"organization_id" integer NOT NULL,
  	"color" varchar DEFAULT '#0274B6' NOT NULL
  );
  
  CREATE TABLE "datasets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"currency" varchar,
  	"period_type" "enum_datasets_period_type" DEFAULT 'year' NOT NULL,
  	"is_sample" boolean DEFAULT false,
  	"source_document_date" timestamp(3) with time zone,
  	"source_document_url" varchar,
  	"data_updated_at" timestamp(3) with time zone NOT NULL,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "datasets_locales" (
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"unit" varchar NOT NULL,
  	"standard" varchar,
  	"method" varchar,
  	"source_document_title" varchar,
  	"source_document_status" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "datasets_numbers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" numeric,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL
  );
  
  CREATE TABLE "datasets_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "datasets_id" integer;
  ALTER TABLE "datasets_periods" ADD CONSTRAINT "datasets_periods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "datasets_series" ADD CONSTRAINT "datasets_series_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "datasets_series" ADD CONSTRAINT "datasets_series_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "datasets_locales" ADD CONSTRAINT "datasets_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "datasets_numbers" ADD CONSTRAINT "datasets_numbers_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "datasets_rels" ADD CONSTRAINT "datasets_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "datasets_rels" ADD CONSTRAINT "datasets_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "datasets_periods_order_idx" ON "datasets_periods" USING btree ("_order");
  CREATE INDEX "datasets_periods_parent_id_idx" ON "datasets_periods" USING btree ("_parent_id");
  CREATE INDEX "datasets_series_order_idx" ON "datasets_series" USING btree ("_order");
  CREATE INDEX "datasets_series_parent_id_idx" ON "datasets_series" USING btree ("_parent_id");
  CREATE INDEX "datasets_series_organization_idx" ON "datasets_series" USING btree ("organization_id");
  CREATE UNIQUE INDEX "datasets_slug_idx" ON "datasets" USING btree ("slug");
  CREATE INDEX "datasets_updated_at_idx" ON "datasets" USING btree ("updated_at");
  CREATE INDEX "datasets_created_at_idx" ON "datasets" USING btree ("created_at");
  CREATE UNIQUE INDEX "datasets_locales_locale_parent_id_unique" ON "datasets_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "datasets_locales_parent_id_idx" ON "datasets_locales" USING btree ("_parent_id");
  CREATE INDEX "datasets_numbers_order_parent_idx" ON "datasets_numbers" USING btree ("order","parent_id");
  CREATE INDEX "datasets_rels_order_idx" ON "datasets_rels" USING btree ("order");
  CREATE INDEX "datasets_rels_parent_idx" ON "datasets_rels" USING btree ("parent_id");
  CREATE INDEX "datasets_rels_path_idx" ON "datasets_rels" USING btree ("path");
  CREATE INDEX "datasets_rels_articles_id_idx" ON "datasets_rels" USING btree ("articles_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_datasets_fk" FOREIGN KEY ("datasets_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_datasets_id_idx" ON "payload_locked_documents_rels" USING btree ("datasets_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "datasets_periods" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "datasets_series" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "datasets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "datasets_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "datasets_numbers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "datasets_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "datasets_periods" CASCADE;
  DROP TABLE "datasets_series" CASCADE;
  DROP TABLE "datasets" CASCADE;
  DROP TABLE "datasets_locales" CASCADE;
  DROP TABLE "datasets_numbers" CASCADE;
  DROP TABLE "datasets_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_datasets_fk";
  
  DROP INDEX "payload_locked_documents_rels_datasets_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "datasets_id";
  DROP TYPE "public"."enum_datasets_period_type";`)
}
