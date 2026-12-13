import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_analytics_daily_metric" AS ENUM('pageview', 'landing', 'cta_view', 'cta_click', 'rec_click', 'markdown_fetch', 'api_request', 'crawl');
  CREATE TABLE "analytics_daily" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"day" varchar NOT NULL,
  	"metric" "enum_analytics_daily_metric" NOT NULL,
  	"dim1" varchar DEFAULT '' NOT NULL,
  	"dim2" varchar DEFAULT '' NOT NULL,
  	"dim3" varchar DEFAULT '' NOT NULL,
  	"count" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "crawl_imports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sha256" varchar NOT NULL,
  	"filename" varchar,
  	"lines" numeric,
  	"bot_hits" numeric,
  	"verified_hits" numeric,
  	"skipped" numeric,
  	"period_from" varchar,
  	"period_to" varchar,
  	"verification_notes" jsonb,
  	"created_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "analytics_daily_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "crawl_imports_id" integer;
  ALTER TABLE "crawl_imports" ADD CONSTRAINT "crawl_imports_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "analytics_daily_day_idx" ON "analytics_daily" USING btree ("day");
  CREATE INDEX "analytics_daily_updated_at_idx" ON "analytics_daily" USING btree ("updated_at");
  CREATE INDEX "analytics_daily_created_at_idx" ON "analytics_daily" USING btree ("created_at");
  CREATE UNIQUE INDEX "day_metric_dim1_dim2_dim3_idx" ON "analytics_daily" USING btree ("day","metric","dim1","dim2","dim3");
  CREATE UNIQUE INDEX "crawl_imports_sha256_idx" ON "crawl_imports" USING btree ("sha256");
  CREATE INDEX "crawl_imports_created_by_idx" ON "crawl_imports" USING btree ("created_by_id");
  CREATE INDEX "crawl_imports_updated_at_idx" ON "crawl_imports" USING btree ("updated_at");
  CREATE INDEX "crawl_imports_created_at_idx" ON "crawl_imports" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_analytics_daily_fk" FOREIGN KEY ("analytics_daily_id") REFERENCES "public"."analytics_daily"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_crawl_imports_fk" FOREIGN KEY ("crawl_imports_id") REFERENCES "public"."crawl_imports"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_analytics_daily_id_idx" ON "payload_locked_documents_rels" USING btree ("analytics_daily_id");
  CREATE INDEX "payload_locked_documents_rels_crawl_imports_id_idx" ON "payload_locked_documents_rels" USING btree ("crawl_imports_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "analytics_daily" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "crawl_imports" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "analytics_daily" CASCADE;
  DROP TABLE "crawl_imports" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_analytics_daily_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_crawl_imports_fk";
  
  DROP INDEX "payload_locked_documents_rels_analytics_daily_id_idx";
  DROP INDEX "payload_locked_documents_rels_crawl_imports_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "analytics_daily_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "crawl_imports_id";
  DROP TYPE "public"."enum_analytics_daily_metric";`)
}
