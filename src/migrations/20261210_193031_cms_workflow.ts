import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_articles_publishedat_tz" AS ENUM('Asia/Samarkand');
  CREATE TYPE "public"."enum_articles_contentupdatedat_tz" AS ENUM('Asia/Samarkand');
  CREATE TYPE "public"."enum__articles_v_version_publishedat_tz" AS ENUM('Asia/Samarkand');
  CREATE TYPE "public"."enum__articles_v_version_contentupdatedat_tz" AS ENUM('Asia/Samarkand');
  CREATE TYPE "public"."enum_audit_log_locales_published" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum_audit_log_locales_missing" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum_audit_log_action" AS ENUM('approve', 'publish', 'publish_exception', 'unpublish', 'slug_change', 'schedule_failed', 'role_change');
  
  CREATE TABLE "audit_log_locales_published" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_audit_log_locales_published",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "audit_log_locales_missing" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_audit_log_locales_missing",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "audit_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"action" "enum_audit_log_action" NOT NULL,
  	"summary" varchar,
  	"user_id" integer,
  	"article_id" integer,
  	"target_user_id" integer,
  	"reason" varchar,
  	"from_url" varchar,
  	"to_url" varchar,
  	"details" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "articles" ADD COLUMN "approved_at" timestamp(3) with time zone;
  ALTER TABLE "articles" ADD COLUMN "publishedat_tz" "enum_articles_publishedat_tz" DEFAULT 'Asia/Samarkand';
  ALTER TABLE "articles" ADD COLUMN "contentupdatedat_tz" "enum_articles_contentupdatedat_tz" DEFAULT 'Asia/Samarkand';
  ALTER TABLE "_articles_v" ADD COLUMN "version_approved_at" timestamp(3) with time zone;
  ALTER TABLE "_articles_v" ADD COLUMN "version_publishedat_tz" "enum__articles_v_version_publishedat_tz" DEFAULT 'Asia/Samarkand';
  ALTER TABLE "_articles_v" ADD COLUMN "version_contentupdatedat_tz" "enum__articles_v_version_contentupdatedat_tz" DEFAULT 'Asia/Samarkand';
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "audit_log_id" integer;
  ALTER TABLE "audit_log_locales_published" ADD CONSTRAINT "audit_log_locales_published_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."audit_log"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "audit_log_locales_missing" ADD CONSTRAINT "audit_log_locales_missing_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."audit_log"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "audit_log_locales_published_order_idx" ON "audit_log_locales_published" USING btree ("order");
  CREATE INDEX "audit_log_locales_published_parent_idx" ON "audit_log_locales_published" USING btree ("parent_id");
  CREATE INDEX "audit_log_locales_missing_order_idx" ON "audit_log_locales_missing" USING btree ("order");
  CREATE INDEX "audit_log_locales_missing_parent_idx" ON "audit_log_locales_missing" USING btree ("parent_id");
  CREATE INDEX "audit_log_action_idx" ON "audit_log" USING btree ("action");
  CREATE INDEX "audit_log_user_idx" ON "audit_log" USING btree ("user_id");
  CREATE INDEX "audit_log_article_idx" ON "audit_log" USING btree ("article_id");
  CREATE INDEX "audit_log_target_user_idx" ON "audit_log" USING btree ("target_user_id");
  CREATE INDEX "audit_log_updated_at_idx" ON "audit_log" USING btree ("updated_at");
  CREATE INDEX "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audit_log_fk" FOREIGN KEY ("audit_log_id") REFERENCES "public"."audit_log"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_audit_log_id_idx" ON "payload_locked_documents_rels" USING btree ("audit_log_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "audit_log_locales_published" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "audit_log_locales_missing" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "audit_log" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "audit_log_locales_published" CASCADE;
  DROP TABLE "audit_log_locales_missing" CASCADE;
  DROP TABLE "audit_log" CASCADE;
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_audit_log_fk";
  DROP INDEX "payload_locked_documents_rels_audit_log_id_idx";
  ALTER TABLE "articles" DROP COLUMN "approved_at";
  ALTER TABLE "articles" DROP COLUMN "publishedat_tz";
  ALTER TABLE "articles" DROP COLUMN "contentupdatedat_tz";
  ALTER TABLE "_articles_v" DROP COLUMN "version_approved_at";
  ALTER TABLE "_articles_v" DROP COLUMN "version_publishedat_tz";
  ALTER TABLE "_articles_v" DROP COLUMN "version_contentupdatedat_tz";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "audit_log_id";
  DROP TYPE "public"."enum_articles_publishedat_tz";
  DROP TYPE "public"."enum_articles_contentupdatedat_tz";
  DROP TYPE "public"."enum__articles_v_version_publishedat_tz";
  DROP TYPE "public"."enum__articles_v_version_contentupdatedat_tz";
  DROP TYPE "public"."enum_audit_log_locales_published";
  DROP TYPE "public"."enum_audit_log_locales_missing";
  DROP TYPE "public"."enum_audit_log_action";`)
}
