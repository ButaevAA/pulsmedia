import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_benchmark_prompts_locale" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum_benchmark_prompts_category" AS ENUM('banks', 'fintech', 'payments', 'islamic-finance', 'regulation', 'statistics', 'products', 'other');
  CREATE TYPE "public"."enum_benchmark_prompts_test_group" AS ENUM('control', 'treatment');
  CREATE TYPE "public"."enum_benchmark_prompts_status" AS ENUM('draft', 'approved', 'retired');
  CREATE TYPE "public"."enum_benchmark_runs_platform" AS ENUM('chatgpt', 'gemini', 'claude', 'perplexity', 'copilot', 'other');
  CREATE TYPE "public"."enum_benchmark_runs_locale" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum_benchmark_runs_source" AS ENUM('manual-ui', 'api', 'import');
  CREATE TYPE "public"."enum_benchmark_responses_citations_review" AS ENUM('unchecked', 'correct', 'incorrect');
  CREATE TYPE "public"."enum_benchmark_responses_status" AS ENUM('valid', 'error', 'refused', 'no-answer');
  CREATE TABLE "benchmark_prompts_target_urls" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "benchmark_prompts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"prompt_id" varchar NOT NULL,
  	"locale" "enum_benchmark_prompts_locale" NOT NULL,
  	"text" varchar NOT NULL,
  	"category" "enum_benchmark_prompts_category" NOT NULL,
  	"intent" varchar,
  	"test_group" "enum_benchmark_prompts_test_group" DEFAULT 'control' NOT NULL,
  	"status" "enum_benchmark_prompts_status" DEFAULT 'draft' NOT NULL,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "benchmark_prompts_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"organizations_id" integer,
  	"topics_id" integer
  );
  
  CREATE TABLE "benchmark_runs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"platform" "enum_benchmark_runs_platform" NOT NULL,
  	"model" varchar,
  	"search_mode" varchar,
  	"locale" "enum_benchmark_runs_locale",
  	"source" "enum_benchmark_runs_source" DEFAULT 'manual-ui' NOT NULL,
  	"started_at" timestamp(3) with time zone NOT NULL,
  	"finished_at" timestamp(3) with time zone,
  	"notes" varchar,
  	"quota_max_prompts" numeric,
  	"quota_max_requests_per_minute" numeric,
  	"quota_budget_usd" numeric,
  	"responses_count" numeric DEFAULT 0,
  	"valid_count" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "benchmark_responses_citations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar NOT NULL,
  	"position" numeric,
  	"is_puls" boolean DEFAULT false,
  	"review" "enum_benchmark_responses_citations_review" DEFAULT 'unchecked' NOT NULL,
  	"review_note" varchar,
  	"reviewed_by_id" integer,
  	"reviewed_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "benchmark_responses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"prompt_key" varchar,
  	"run_id" integer NOT NULL,
  	"prompt_id" integer NOT NULL,
  	"status" "enum_benchmark_responses_status" DEFAULT 'valid' NOT NULL,
  	"answered_at" timestamp(3) with time zone,
  	"response_excerpt" varchar,
  	"brand_mentioned" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "benchmark_prompts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "benchmark_runs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "benchmark_responses_id" integer;
  ALTER TABLE "benchmark_prompts_target_urls" ADD CONSTRAINT "benchmark_prompts_target_urls_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."benchmark_prompts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "benchmark_prompts_rels" ADD CONSTRAINT "benchmark_prompts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."benchmark_prompts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "benchmark_prompts_rels" ADD CONSTRAINT "benchmark_prompts_rels_organizations_fk" FOREIGN KEY ("organizations_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "benchmark_prompts_rels" ADD CONSTRAINT "benchmark_prompts_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "benchmark_responses_citations" ADD CONSTRAINT "benchmark_responses_citations_reviewed_by_id_users_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "benchmark_responses_citations" ADD CONSTRAINT "benchmark_responses_citations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."benchmark_responses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "benchmark_responses" ADD CONSTRAINT "benchmark_responses_run_id_benchmark_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."benchmark_runs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "benchmark_responses" ADD CONSTRAINT "benchmark_responses_prompt_id_benchmark_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."benchmark_prompts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "benchmark_prompts_target_urls_order_idx" ON "benchmark_prompts_target_urls" USING btree ("_order");
  CREATE INDEX "benchmark_prompts_target_urls_parent_id_idx" ON "benchmark_prompts_target_urls" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "benchmark_prompts_prompt_id_idx" ON "benchmark_prompts" USING btree ("prompt_id");
  CREATE INDEX "benchmark_prompts_locale_idx" ON "benchmark_prompts" USING btree ("locale");
  CREATE INDEX "benchmark_prompts_status_idx" ON "benchmark_prompts" USING btree ("status");
  CREATE INDEX "benchmark_prompts_updated_at_idx" ON "benchmark_prompts" USING btree ("updated_at");
  CREATE INDEX "benchmark_prompts_created_at_idx" ON "benchmark_prompts" USING btree ("created_at");
  CREATE INDEX "benchmark_prompts_rels_order_idx" ON "benchmark_prompts_rels" USING btree ("order");
  CREATE INDEX "benchmark_prompts_rels_parent_idx" ON "benchmark_prompts_rels" USING btree ("parent_id");
  CREATE INDEX "benchmark_prompts_rels_path_idx" ON "benchmark_prompts_rels" USING btree ("path");
  CREATE INDEX "benchmark_prompts_rels_organizations_id_idx" ON "benchmark_prompts_rels" USING btree ("organizations_id");
  CREATE INDEX "benchmark_prompts_rels_topics_id_idx" ON "benchmark_prompts_rels" USING btree ("topics_id");
  CREATE INDEX "benchmark_runs_platform_idx" ON "benchmark_runs" USING btree ("platform");
  CREATE INDEX "benchmark_runs_updated_at_idx" ON "benchmark_runs" USING btree ("updated_at");
  CREATE INDEX "benchmark_runs_created_at_idx" ON "benchmark_runs" USING btree ("created_at");
  CREATE INDEX "benchmark_responses_citations_order_idx" ON "benchmark_responses_citations" USING btree ("_order");
  CREATE INDEX "benchmark_responses_citations_parent_id_idx" ON "benchmark_responses_citations" USING btree ("_parent_id");
  CREATE INDEX "benchmark_responses_citations_reviewed_by_idx" ON "benchmark_responses_citations" USING btree ("reviewed_by_id");
  CREATE INDEX "benchmark_responses_run_idx" ON "benchmark_responses" USING btree ("run_id");
  CREATE INDEX "benchmark_responses_prompt_idx" ON "benchmark_responses" USING btree ("prompt_id");
  CREATE INDEX "benchmark_responses_updated_at_idx" ON "benchmark_responses" USING btree ("updated_at");
  CREATE INDEX "benchmark_responses_created_at_idx" ON "benchmark_responses" USING btree ("created_at");
  CREATE UNIQUE INDEX "run_prompt_idx" ON "benchmark_responses" USING btree ("run_id","prompt_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_benchmark_prompts_fk" FOREIGN KEY ("benchmark_prompts_id") REFERENCES "public"."benchmark_prompts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_benchmark_runs_fk" FOREIGN KEY ("benchmark_runs_id") REFERENCES "public"."benchmark_runs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_benchmark_responses_fk" FOREIGN KEY ("benchmark_responses_id") REFERENCES "public"."benchmark_responses"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_benchmark_prompts_id_idx" ON "payload_locked_documents_rels" USING btree ("benchmark_prompts_id");
  CREATE INDEX "payload_locked_documents_rels_benchmark_runs_id_idx" ON "payload_locked_documents_rels" USING btree ("benchmark_runs_id");
  CREATE INDEX "payload_locked_documents_rels_benchmark_responses_id_idx" ON "payload_locked_documents_rels" USING btree ("benchmark_responses_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "benchmark_prompts_target_urls" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benchmark_prompts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benchmark_prompts_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benchmark_runs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benchmark_responses_citations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "benchmark_responses" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "benchmark_prompts_target_urls" CASCADE;
  DROP TABLE "benchmark_prompts" CASCADE;
  DROP TABLE "benchmark_prompts_rels" CASCADE;
  DROP TABLE "benchmark_runs" CASCADE;
  DROP TABLE "benchmark_responses_citations" CASCADE;
  DROP TABLE "benchmark_responses" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_benchmark_prompts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_benchmark_runs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_benchmark_responses_fk";
  
  DROP INDEX "payload_locked_documents_rels_benchmark_prompts_id_idx";
  DROP INDEX "payload_locked_documents_rels_benchmark_runs_id_idx";
  DROP INDEX "payload_locked_documents_rels_benchmark_responses_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "benchmark_prompts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "benchmark_runs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "benchmark_responses_id";
  DROP TYPE "public"."enum_benchmark_prompts_locale";
  DROP TYPE "public"."enum_benchmark_prompts_category";
  DROP TYPE "public"."enum_benchmark_prompts_test_group";
  DROP TYPE "public"."enum_benchmark_prompts_status";
  DROP TYPE "public"."enum_benchmark_runs_platform";
  DROP TYPE "public"."enum_benchmark_runs_locale";
  DROP TYPE "public"."enum_benchmark_runs_source";
  DROP TYPE "public"."enum_benchmark_responses_citations_review";
  DROP TYPE "public"."enum_benchmark_responses_status";`)
}
