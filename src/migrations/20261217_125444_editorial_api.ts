import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_media_image_kind" AS ENUM('event_photo', 'archive_photo');
  CREATE TYPE "public"."enum_media_uploaded_via" AS ENUM('cms', 'editorial_api');
  CREATE TYPE "public"."enum_editorial_api_keys_scopes" AS ENUM('media:write', 'articles:read', 'articles:draft:write', 'articles:publish');
  CREATE TYPE "public"."enum_editorial_api_keys_environment" AS ENUM('test', 'live');
  CREATE TYPE "public"."enum_editorial_api_log_action" AS ENUM('whoami', 'media.upload', 'media.read', 'article.create', 'article.read', 'article.update', 'article.publish', 'unknown');
  CREATE TYPE "public"."enum_editorial_api_idempotency_state" AS ENUM('pending', 'done');
  CREATE TABLE "articles_keywords" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "_articles_v_version_keywords" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "editorial_api_keys_scopes" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_editorial_api_keys_scopes",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "editorial_api_keys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"key_id" varchar NOT NULL,
  	"secret_hash" varchar NOT NULL,
  	"environment" "enum_editorial_api_keys_environment" NOT NULL,
  	"service_user_id" integer NOT NULL,
  	"expires_at" timestamp(3) with time zone,
  	"revoked" boolean DEFAULT false,
  	"revoked_at" timestamp(3) with time zone,
  	"replaced_by" varchar,
  	"last_used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "editorial_api_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"request_id" varchar,
  	"api_key_id" integer,
  	"key_id" varchar,
  	"service_user_id" integer,
  	"action" "enum_editorial_api_log_action",
  	"method" varchar,
  	"path" varchar,
  	"status" numeric,
  	"outcome" varchar,
  	"article_id" integer,
  	"media_id" integer,
  	"idempotency_replay" boolean,
  	"duration_ms" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "editorial_api_idempotency" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key_id" varchar NOT NULL,
  	"idem_key" varchar NOT NULL,
  	"operation" varchar NOT NULL,
  	"request_hash" varchar NOT NULL,
  	"state" "enum_editorial_api_idempotency_state" DEFAULT 'pending' NOT NULL,
  	"status" numeric,
  	"response" jsonb,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "articles" ADD COLUMN "event_date" timestamp(3) with time zone;
  ALTER TABLE "_articles_v" ADD COLUMN "version_event_date" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "source_url" varchar;
  ALTER TABLE "media" ADD COLUMN "image_kind" "enum_media_image_kind";
  ALTER TABLE "media" ADD COLUMN "provenance_checked_by" varchar;
  ALTER TABLE "media" ADD COLUMN "provenance_checked_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "provenance_usage_basis" varchar;
  ALTER TABLE "media" ADD COLUMN "uploaded_via" "enum_media_uploaded_via" DEFAULT 'cms';
  ALTER TABLE "users" ADD COLUMN "service_account" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "editorial_api_keys_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "editorial_api_log_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "editorial_api_idempotency_id" integer;
  ALTER TABLE "articles_keywords" ADD CONSTRAINT "articles_keywords_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_keywords" ADD CONSTRAINT "_articles_v_version_keywords_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "editorial_api_keys_scopes" ADD CONSTRAINT "editorial_api_keys_scopes_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."editorial_api_keys"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "editorial_api_keys" ADD CONSTRAINT "editorial_api_keys_service_user_id_users_id_fk" FOREIGN KEY ("service_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "editorial_api_log" ADD CONSTRAINT "editorial_api_log_api_key_id_editorial_api_keys_id_fk" FOREIGN KEY ("api_key_id") REFERENCES "public"."editorial_api_keys"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "editorial_api_log" ADD CONSTRAINT "editorial_api_log_service_user_id_users_id_fk" FOREIGN KEY ("service_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "editorial_api_log" ADD CONSTRAINT "editorial_api_log_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "editorial_api_log" ADD CONSTRAINT "editorial_api_log_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "articles_keywords_order_idx" ON "articles_keywords" USING btree ("_order");
  CREATE INDEX "articles_keywords_parent_id_idx" ON "articles_keywords" USING btree ("_parent_id");
  CREATE INDEX "articles_keywords_locale_idx" ON "articles_keywords" USING btree ("_locale");
  CREATE INDEX "_articles_v_version_keywords_order_idx" ON "_articles_v_version_keywords" USING btree ("_order");
  CREATE INDEX "_articles_v_version_keywords_parent_id_idx" ON "_articles_v_version_keywords" USING btree ("_parent_id");
  CREATE INDEX "_articles_v_version_keywords_locale_idx" ON "_articles_v_version_keywords" USING btree ("_locale");
  CREATE INDEX "editorial_api_keys_scopes_order_idx" ON "editorial_api_keys_scopes" USING btree ("order");
  CREATE INDEX "editorial_api_keys_scopes_parent_idx" ON "editorial_api_keys_scopes" USING btree ("parent_id");
  CREATE UNIQUE INDEX "editorial_api_keys_key_id_idx" ON "editorial_api_keys" USING btree ("key_id");
  CREATE INDEX "editorial_api_keys_service_user_idx" ON "editorial_api_keys" USING btree ("service_user_id");
  CREATE INDEX "editorial_api_keys_updated_at_idx" ON "editorial_api_keys" USING btree ("updated_at");
  CREATE INDEX "editorial_api_keys_created_at_idx" ON "editorial_api_keys" USING btree ("created_at");
  CREATE INDEX "editorial_api_log_request_id_idx" ON "editorial_api_log" USING btree ("request_id");
  CREATE INDEX "editorial_api_log_api_key_idx" ON "editorial_api_log" USING btree ("api_key_id");
  CREATE INDEX "editorial_api_log_key_id_idx" ON "editorial_api_log" USING btree ("key_id");
  CREATE INDEX "editorial_api_log_service_user_idx" ON "editorial_api_log" USING btree ("service_user_id");
  CREATE INDEX "editorial_api_log_action_idx" ON "editorial_api_log" USING btree ("action");
  CREATE INDEX "editorial_api_log_article_idx" ON "editorial_api_log" USING btree ("article_id");
  CREATE INDEX "editorial_api_log_media_idx" ON "editorial_api_log" USING btree ("media_id");
  CREATE INDEX "editorial_api_log_updated_at_idx" ON "editorial_api_log" USING btree ("updated_at");
  CREATE INDEX "editorial_api_log_created_at_idx" ON "editorial_api_log" USING btree ("created_at");
  CREATE INDEX "editorial_api_idempotency_expires_at_idx" ON "editorial_api_idempotency" USING btree ("expires_at");
  CREATE INDEX "editorial_api_idempotency_updated_at_idx" ON "editorial_api_idempotency" USING btree ("updated_at");
  CREATE INDEX "editorial_api_idempotency_created_at_idx" ON "editorial_api_idempotency" USING btree ("created_at");
  CREATE UNIQUE INDEX "keyId_idemKey_idx" ON "editorial_api_idempotency" USING btree ("key_id","idem_key");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_editorial_api_keys_fk" FOREIGN KEY ("editorial_api_keys_id") REFERENCES "public"."editorial_api_keys"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_editorial_api_log_fk" FOREIGN KEY ("editorial_api_log_id") REFERENCES "public"."editorial_api_log"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_editorial_api_idempotency_fk" FOREIGN KEY ("editorial_api_idempotency_id") REFERENCES "public"."editorial_api_idempotency"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_editorial_api_keys_id_idx" ON "payload_locked_documents_rels" USING btree ("editorial_api_keys_id");
  CREATE INDEX "payload_locked_documents_rels_editorial_api_log_id_idx" ON "payload_locked_documents_rels" USING btree ("editorial_api_log_id");
  CREATE INDEX "payload_locked_documents_rels_editorial_api_idempotency__idx" ON "payload_locked_documents_rels" USING btree ("editorial_api_idempotency_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Tartib qo‘lda tuzatilgan: generator jadvallarni CASCADE bilan avval o‘chirib, keyin o‘sha FK’larni
  // DROP CONSTRAINT qilardi (CASCADE ularni allaqachon olib tashlagani uchun xato). Avval
  // payload_locked_documents_rels bog‘lanishlari, keyin jadvallar, ustunlar va turlar.
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_editorial_api_keys_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_editorial_api_log_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_editorial_api_idempotency_fk";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_editorial_api_keys_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_editorial_api_log_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_editorial_api_idempotency__idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "editorial_api_keys_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "editorial_api_log_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "editorial_api_idempotency_id";
  DROP TABLE IF EXISTS "articles_keywords" CASCADE;
  DROP TABLE IF EXISTS "_articles_v_version_keywords" CASCADE;
  DROP TABLE IF EXISTS "editorial_api_keys_scopes" CASCADE;
  DROP TABLE IF EXISTS "editorial_api_log" CASCADE;
  DROP TABLE IF EXISTS "editorial_api_idempotency" CASCADE;
  DROP TABLE IF EXISTS "editorial_api_keys" CASCADE;
  ALTER TABLE "articles" DROP COLUMN IF EXISTS "event_date";
  ALTER TABLE "_articles_v" DROP COLUMN IF EXISTS "version_event_date";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "source_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "image_kind";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "provenance_checked_by";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "provenance_checked_at";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "provenance_usage_basis";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "uploaded_via";
  ALTER TABLE "users" DROP COLUMN IF EXISTS "service_account";
  DROP TYPE IF EXISTS "public"."enum_media_image_kind";
  DROP TYPE IF EXISTS "public"."enum_media_uploaded_via";
  DROP TYPE IF EXISTS "public"."enum_editorial_api_keys_scopes";
  DROP TYPE IF EXISTS "public"."enum_editorial_api_keys_environment";
  DROP TYPE IF EXISTS "public"."enum_editorial_api_log_action";
  DROP TYPE IF EXISTS "public"."enum_editorial_api_idempotency_state";`)
}
