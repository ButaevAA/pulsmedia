import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_organizations_relationships_type" AS ENUM('parent', 'subsidiary', 'partner', 'operator', 'regulated-by', 'other');
  CREATE TYPE "public"."enum_organizations_license_status" AS ENUM('active', 'revoked', 'suspended', 'unknown');
  ALTER TYPE "public"."enum_organizations_type" ADD VALUE 'government';
  ALTER TYPE "public"."enum_organizations_type" ADD VALUE 'other';
  CREATE TABLE "articles_entity_suggestions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"organization_id" integer,
  	"matched" varchar
  );
  
  CREATE TABLE "_articles_v_version_entity_suggestions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"organization_id" integer,
  	"matched" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "organizations_ownership" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"owner_name" varchar,
  	"owner_organization_id" integer,
  	"share" numeric,
  	"as_of" timestamp(3) with time zone,
  	"verified" boolean DEFAULT false,
  	"source_ref_id" integer
  );
  
  CREATE TABLE "organizations_relationships" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_organizations_relationships_type" NOT NULL,
  	"target_id" integer NOT NULL,
  	"since" timestamp(3) with time zone,
  	"source_ref_id" integer
  );
  
  CREATE TABLE "organizations_services" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "organizations_payment_system_use_cases" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "organizations_payment_system_fees" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"amount" numeric,
  	"currency" varchar,
  	"effective_from" timestamp(3) with time zone,
  	"source_ref_id" integer
  );
  
  CREATE TABLE "organizations_payment_system_fees_locales" (
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "organizations" ADD COLUMN "brand_name" varchar;
  ALTER TABLE "organizations" ADD COLUMN "country" varchar;
  ALTER TABLE "organizations" ADD COLUMN "identifiers_inn" varchar;
  ALTER TABLE "organizations" ADD COLUMN "identifiers_swift" varchar;
  ALTER TABLE "organizations" ADD COLUMN "identifiers_cbu_code" varchar;
  ALTER TABLE "organizations" ADD COLUMN "identifiers_lei" varchar;
  ALTER TABLE "organizations" ADD COLUMN "license_number" varchar;
  ALTER TABLE "organizations" ADD COLUMN "license_issued_at" timestamp(3) with time zone;
  ALTER TABLE "organizations" ADD COLUMN "license_status" "enum_organizations_license_status";
  ALTER TABLE "organizations" ADD COLUMN "license_source_ref_id" integer;
  ALTER TABLE "organizations" ADD COLUMN "regulator_id" integer;
  ALTER TABLE "organizations" ADD COLUMN "payment_system_operator_id" integer;
  ALTER TABLE "organizations" ADD COLUMN "payment_system_rails" varchar;
  ALTER TABLE "organizations_locales" ADD COLUMN "legal_name" varchar;
  ALTER TABLE "organizations_rels" ADD COLUMN "sources_id" integer;
  ALTER TABLE "articles_entity_suggestions" ADD CONSTRAINT "articles_entity_suggestions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles_entity_suggestions" ADD CONSTRAINT "articles_entity_suggestions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_entity_suggestions" ADD CONSTRAINT "_articles_v_version_entity_suggestions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_entity_suggestions" ADD CONSTRAINT "_articles_v_version_entity_suggestions_organization_57ad9d06_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_ownership" ADD CONSTRAINT "organizations_ownership_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_ownership" ADD CONSTRAINT "organizations_ownership_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_ownership" ADD CONSTRAINT "organizations_ownership_owner_organization_id_organ_40226762_fk" FOREIGN KEY ("owner_organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_relationships" ADD CONSTRAINT "organizations_relationships_target_id_organizations_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_relationships" ADD CONSTRAINT "organizations_relationships_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_relationships" ADD CONSTRAINT "organizations_relationships_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_services" ADD CONSTRAINT "organizations_services_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_payment_system_use_cases" ADD CONSTRAINT "organizations_payment_system_use_cases_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_payment_system_fees" ADD CONSTRAINT "organizations_payment_system_fees_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_payment_system_fees" ADD CONSTRAINT "organizations_payment_system_fees_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_payment_system_fees_locales" ADD CONSTRAINT "organizations_payment_system_fees_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations_payment_system_fees"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_entity_suggestions_order_idx" ON "articles_entity_suggestions" USING btree ("_order");
  CREATE INDEX "articles_entity_suggestions_parent_id_idx" ON "articles_entity_suggestions" USING btree ("_parent_id");
  CREATE INDEX "articles_entity_suggestions_locale_idx" ON "articles_entity_suggestions" USING btree ("_locale");
  CREATE INDEX "articles_entity_suggestions_organization_idx" ON "articles_entity_suggestions" USING btree ("organization_id");
  CREATE INDEX "_articles_v_version_entity_suggestions_order_idx" ON "_articles_v_version_entity_suggestions" USING btree ("_order");
  CREATE INDEX "_articles_v_version_entity_suggestions_parent_id_idx" ON "_articles_v_version_entity_suggestions" USING btree ("_parent_id");
  CREATE INDEX "_articles_v_version_entity_suggestions_locale_idx" ON "_articles_v_version_entity_suggestions" USING btree ("_locale");
  CREATE INDEX "_articles_v_version_entity_suggestions_organization_idx" ON "_articles_v_version_entity_suggestions" USING btree ("organization_id");
  CREATE INDEX "organizations_ownership_order_idx" ON "organizations_ownership" USING btree ("_order");
  CREATE INDEX "organizations_ownership_parent_id_idx" ON "organizations_ownership" USING btree ("_parent_id");
  CREATE INDEX "organizations_ownership_owner_organization_idx" ON "organizations_ownership" USING btree ("owner_organization_id");
  CREATE INDEX "organizations_ownership_source_ref_idx" ON "organizations_ownership" USING btree ("source_ref_id");
  CREATE INDEX "organizations_relationships_order_idx" ON "organizations_relationships" USING btree ("_order");
  CREATE INDEX "organizations_relationships_parent_id_idx" ON "organizations_relationships" USING btree ("_parent_id");
  CREATE INDEX "organizations_relationships_target_idx" ON "organizations_relationships" USING btree ("target_id");
  CREATE INDEX "organizations_relationships_source_ref_idx" ON "organizations_relationships" USING btree ("source_ref_id");
  CREATE INDEX "organizations_services_order_idx" ON "organizations_services" USING btree ("_order");
  CREATE INDEX "organizations_services_parent_id_idx" ON "organizations_services" USING btree ("_parent_id");
  CREATE INDEX "organizations_services_locale_idx" ON "organizations_services" USING btree ("_locale");
  CREATE INDEX "organizations_payment_system_use_cases_order_idx" ON "organizations_payment_system_use_cases" USING btree ("_order");
  CREATE INDEX "organizations_payment_system_use_cases_parent_id_idx" ON "organizations_payment_system_use_cases" USING btree ("_parent_id");
  CREATE INDEX "organizations_payment_system_use_cases_locale_idx" ON "organizations_payment_system_use_cases" USING btree ("_locale");
  CREATE INDEX "organizations_payment_system_fees_order_idx" ON "organizations_payment_system_fees" USING btree ("_order");
  CREATE INDEX "organizations_payment_system_fees_parent_id_idx" ON "organizations_payment_system_fees" USING btree ("_parent_id");
  CREATE INDEX "organizations_payment_system_fees_source_ref_idx" ON "organizations_payment_system_fees" USING btree ("source_ref_id");
  CREATE UNIQUE INDEX "organizations_payment_system_fees_locales_locale_parent_id_u" ON "organizations_payment_system_fees_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "organizations_payment_system_fees_locales_parent_id_idx" ON "organizations_payment_system_fees_locales" USING btree ("_parent_id");
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_license_source_ref_id_sources_id_fk" FOREIGN KEY ("license_source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_regulator_id_organizations_id_fk" FOREIGN KEY ("regulator_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_payment_system_operator_id_organizations_id_fk" FOREIGN KEY ("payment_system_operator_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_rels" ADD CONSTRAINT "organizations_rels_sources_fk" FOREIGN KEY ("sources_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "organizations_license_license_source_ref_idx" ON "organizations" USING btree ("license_source_ref_id");
  CREATE INDEX "organizations_regulator_idx" ON "organizations" USING btree ("regulator_id");
  CREATE INDEX "organizations_payment_system_payment_system_operator_idx" ON "organizations" USING btree ("payment_system_operator_id");
  CREATE INDEX "organizations_rels_sources_id_idx" ON "organizations_rels" USING btree ("sources_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles_entity_suggestions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_articles_v_version_entity_suggestions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations_ownership" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations_relationships" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations_services" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations_payment_system_use_cases" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations_payment_system_fees" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations_payment_system_fees_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "articles_entity_suggestions" CASCADE;
  DROP TABLE "_articles_v_version_entity_suggestions" CASCADE;
  DROP TABLE "organizations_ownership" CASCADE;
  DROP TABLE "organizations_relationships" CASCADE;
  DROP TABLE "organizations_services" CASCADE;
  DROP TABLE "organizations_payment_system_use_cases" CASCADE;
  DROP TABLE "organizations_payment_system_fees" CASCADE;
  DROP TABLE "organizations_payment_system_fees_locales" CASCADE;
  ALTER TABLE "organizations" DROP CONSTRAINT "organizations_license_source_ref_id_sources_id_fk";
  
  ALTER TABLE "organizations" DROP CONSTRAINT "organizations_regulator_id_organizations_id_fk";
  
  ALTER TABLE "organizations" DROP CONSTRAINT "organizations_payment_system_operator_id_organizations_id_fk";
  
  ALTER TABLE "organizations_rels" DROP CONSTRAINT "organizations_rels_sources_fk";
  
  ALTER TABLE "organizations" ALTER COLUMN "type" SET DATA TYPE text;
  -- Rollback (yo‘qotishli): yangi turlar eski enum’ga yaqin qiymatga o‘tkaziladi.
  UPDATE "organizations" SET "type" = 'regulator' WHERE "type" = 'government';
  UPDATE "organizations" SET "type" = 'international' WHERE "type" = 'other';
  DROP TYPE "public"."enum_organizations_type";
  CREATE TYPE "public"."enum_organizations_type" AS ENUM('bank', 'payments', 'fintech', 'regulator', 'international');
  ALTER TABLE "organizations" ALTER COLUMN "type" SET DATA TYPE "public"."enum_organizations_type" USING "type"::"public"."enum_organizations_type";
  DROP INDEX "organizations_license_license_source_ref_idx";
  DROP INDEX "organizations_regulator_idx";
  DROP INDEX "organizations_payment_system_payment_system_operator_idx";
  DROP INDEX "organizations_rels_sources_id_idx";
  ALTER TABLE "organizations" DROP COLUMN "brand_name";
  ALTER TABLE "organizations" DROP COLUMN "country";
  ALTER TABLE "organizations" DROP COLUMN "identifiers_inn";
  ALTER TABLE "organizations" DROP COLUMN "identifiers_swift";
  ALTER TABLE "organizations" DROP COLUMN "identifiers_cbu_code";
  ALTER TABLE "organizations" DROP COLUMN "identifiers_lei";
  ALTER TABLE "organizations" DROP COLUMN "license_number";
  ALTER TABLE "organizations" DROP COLUMN "license_issued_at";
  ALTER TABLE "organizations" DROP COLUMN "license_status";
  ALTER TABLE "organizations" DROP COLUMN "license_source_ref_id";
  ALTER TABLE "organizations" DROP COLUMN "regulator_id";
  ALTER TABLE "organizations" DROP COLUMN "payment_system_operator_id";
  ALTER TABLE "organizations" DROP COLUMN "payment_system_rails";
  ALTER TABLE "organizations_locales" DROP COLUMN "legal_name";
  ALTER TABLE "organizations_rels" DROP COLUMN "sources_id";
  DROP TYPE "public"."enum_organizations_relationships_type";
  DROP TYPE "public"."enum_organizations_license_status";`)
}
