import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_datasets_derived_kind" AS ENUM('yoy', 'share', 'pp-change');
  CREATE TYPE "public"."enum_datasets_license" AS ENUM('cc-by-4.0', 'restricted', 'internal');
  CREATE TYPE "public"."enum_dataset_versions_status" AS ENUM('draft', 'approved', 'superseded');
  CREATE TABLE "datasets_derived" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_datasets_derived_kind" NOT NULL,
  	"organization_id" integer,
  	"unit" varchar
  );
  
  CREATE TABLE "datasets_derived_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "dataset_versions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"dataset_id" integer NOT NULL,
  	"version" numeric,
  	"status" "enum_dataset_versions_status" DEFAULT 'draft' NOT NULL,
  	"imported_file" varchar,
  	"row_count" numeric,
  	"diff" jsonb,
  	"approved_by_id" integer,
  	"approved_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "dataset_versions_locales" (
  	"change_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "observations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"dataset_id" integer NOT NULL,
  	"version_id" integer NOT NULL,
  	"organization_id" integer NOT NULL,
  	"period" varchar NOT NULL,
  	"value" numeric,
  	"unit" varchar,
  	"currency" varchar,
  	"source_ref_id" integer,
  	"locator" varchar,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "datasets" ADD COLUMN "current_version_id" integer;
  ALTER TABLE "datasets" ADD COLUMN "license" "enum_datasets_license" DEFAULT 'cc-by-4.0' NOT NULL;
  ALTER TABLE "datasets_locales" ADD COLUMN "coverage" varchar;
  ALTER TABLE "datasets_locales" ADD COLUMN "limitations" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "dataset_versions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "observations_id" integer;
  ALTER TABLE "datasets_derived" ADD CONSTRAINT "datasets_derived_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "datasets_derived" ADD CONSTRAINT "datasets_derived_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "datasets_derived_locales" ADD CONSTRAINT "datasets_derived_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."datasets_derived"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dataset_versions" ADD CONSTRAINT "dataset_versions_dataset_id_datasets_id_fk" FOREIGN KEY ("dataset_id") REFERENCES "public"."datasets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "dataset_versions" ADD CONSTRAINT "dataset_versions_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "dataset_versions_locales" ADD CONSTRAINT "dataset_versions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dataset_versions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "observations" ADD CONSTRAINT "observations_dataset_id_datasets_id_fk" FOREIGN KEY ("dataset_id") REFERENCES "public"."datasets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "observations" ADD CONSTRAINT "observations_version_id_dataset_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."dataset_versions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "observations" ADD CONSTRAINT "observations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "observations" ADD CONSTRAINT "observations_source_ref_id_sources_id_fk" FOREIGN KEY ("source_ref_id") REFERENCES "public"."sources"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "datasets_derived_order_idx" ON "datasets_derived" USING btree ("_order");
  CREATE INDEX "datasets_derived_parent_id_idx" ON "datasets_derived" USING btree ("_parent_id");
  CREATE INDEX "datasets_derived_organization_idx" ON "datasets_derived" USING btree ("organization_id");
  CREATE UNIQUE INDEX "datasets_derived_locales_locale_parent_id_unique" ON "datasets_derived_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "datasets_derived_locales_parent_id_idx" ON "datasets_derived_locales" USING btree ("_parent_id");
  CREATE INDEX "dataset_versions_dataset_idx" ON "dataset_versions" USING btree ("dataset_id");
  CREATE INDEX "dataset_versions_version_idx" ON "dataset_versions" USING btree ("version");
  CREATE INDEX "dataset_versions_approved_by_idx" ON "dataset_versions" USING btree ("approved_by_id");
  CREATE INDEX "dataset_versions_updated_at_idx" ON "dataset_versions" USING btree ("updated_at");
  CREATE INDEX "dataset_versions_created_at_idx" ON "dataset_versions" USING btree ("created_at");
  CREATE UNIQUE INDEX "dataset_versions_locales_locale_parent_id_unique" ON "dataset_versions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "dataset_versions_locales_parent_id_idx" ON "dataset_versions_locales" USING btree ("_parent_id");
  CREATE INDEX "observations_dataset_idx" ON "observations" USING btree ("dataset_id");
  CREATE INDEX "observations_version_idx" ON "observations" USING btree ("version_id");
  CREATE INDEX "observations_organization_idx" ON "observations" USING btree ("organization_id");
  CREATE INDEX "observations_source_ref_idx" ON "observations" USING btree ("source_ref_id");
  CREATE INDEX "observations_updated_at_idx" ON "observations" USING btree ("updated_at");
  CREATE INDEX "observations_created_at_idx" ON "observations" USING btree ("created_at");
  CREATE UNIQUE INDEX "version_organization_period_idx" ON "observations" USING btree ("version_id","organization_id","period");
  ALTER TABLE "datasets" ADD CONSTRAINT "datasets_current_version_id_dataset_versions_id_fk" FOREIGN KEY ("current_version_id") REFERENCES "public"."dataset_versions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_dataset_versions_fk" FOREIGN KEY ("dataset_versions_id") REFERENCES "public"."dataset_versions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_observations_fk" FOREIGN KEY ("observations_id") REFERENCES "public"."observations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "datasets_current_version_idx" ON "datasets" USING btree ("current_version_id");
  CREATE INDEX "payload_locked_documents_rels_dataset_versions_id_idx" ON "payload_locked_documents_rels" USING btree ("dataset_versions_id");
  CREATE INDEX "payload_locked_documents_rels_observations_id_idx" ON "payload_locked_documents_rels" USING btree ("observations_id");`)

  // Ma’lumot ko‘chirish (qo‘shimcha, buzmaydigan): har to‘plamga 1-versiya (tasdiqlangan) va series × periods kuzatuvlari.
  // Eski maydonlar (series, periods, values) o‘zgarmaydi; down() yangi jadvallarni o‘chiradi — eski ma’lumot joyida qoladi.
  await db.execute(sql`
  DROP TABLE IF EXISTS "_kb_ds_obs";
  CREATE TEMP TABLE "_kb_ds_obs" AS
  WITH s AS (
    SELECT "_parent_id" AS ds, "organization_id" AS org, (row_number() OVER (PARTITION BY "_parent_id" ORDER BY "_order")) - 1 AS idx
    FROM "datasets_series"
  ), p AS (
    SELECT "_parent_id" AS ds, "label", row_number() OVER (PARTITION BY "_parent_id" ORDER BY "_order") AS pos
    FROM "datasets_periods"
  ), n AS (
    SELECT "parent_id" AS ds, "path", "number", row_number() OVER (PARTITION BY "parent_id", "path" ORDER BY "order") AS pos
    FROM "datasets_numbers"
  )
  SELECT s.ds, s.org, p."label" AS period, n."number" AS value
  FROM s
  JOIN p ON p.ds = s.ds
  LEFT JOIN n ON n.ds = s.ds AND n."path" = 'series.' || s.idx || '.values' AND n.pos = p.pos
  WHERE s.org IS NOT NULL;

  INSERT INTO "dataset_versions" ("dataset_id", "version", "status", "row_count", "diff", "approved_at")
  SELECT d."id", 1, 'approved',
    (SELECT count(DISTINCT (o.org, o.period)) FROM "_kb_ds_obs" o WHERE o.ds = d."id"),
    jsonb_build_object('added', (SELECT count(DISTINCT (o.org, o.period)) FROM "_kb_ds_obs" o WHERE o.ds = d."id"), 'changed', 0, 'removed', 0, 'unchanged', 0),
    now()
  FROM "datasets" d
  WHERE d."current_version_id" IS NULL AND NOT EXISTS (SELECT 1 FROM "dataset_versions" v WHERE v."dataset_id" = d."id");

  INSERT INTO "dataset_versions_locales" ("change_note", "_locale", "_parent_id")
  SELECT 'Dastlabki ko‘chirish', 'uz', v."id" FROM "dataset_versions" v
  WHERE v."version" = 1 AND NOT EXISTS (SELECT 1 FROM "dataset_versions_locales" l WHERE l."_parent_id" = v."id" AND l."_locale" = 'uz');

  INSERT INTO "observations" ("dataset_id", "version_id", "organization_id", "period", "value", "unit", "currency")
  SELECT o.ds, v."id", o.org, o.period, o.value, dl."unit", NULLIF(d."currency", '')
  FROM "_kb_ds_obs" o
  JOIN "dataset_versions" v ON v."dataset_id" = o.ds AND v."version" = 1
  JOIN "datasets" d ON d."id" = o.ds
  LEFT JOIN "datasets_locales" dl ON dl."_parent_id" = o.ds AND dl."_locale" = 'uz'
  ON CONFLICT ("version_id", "organization_id", "period") DO NOTHING;

  UPDATE "datasets" d SET "current_version_id" = v."id"
  FROM "dataset_versions" v
  WHERE v."dataset_id" = d."id" AND v."version" = 1 AND v."status" = 'approved' AND d."current_version_id" IS NULL;

  DROP TABLE "_kb_ds_obs";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Ko‘chirilgan ma’lumot faqat yangi jadvallarda: ularni o‘chirish eski maydonlarga tegmaydi.
  await db.execute(sql`
   ALTER TABLE "datasets_derived" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "datasets_derived_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dataset_versions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dataset_versions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "observations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "datasets_derived" CASCADE;
  DROP TABLE "datasets_derived_locales" CASCADE;
  DROP TABLE "dataset_versions" CASCADE;
  DROP TABLE "dataset_versions_locales" CASCADE;
  DROP TABLE "observations" CASCADE;
  ALTER TABLE "datasets" DROP CONSTRAINT IF EXISTS "datasets_current_version_id_dataset_versions_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_dataset_versions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_observations_fk";
  
  DROP INDEX IF EXISTS "datasets_current_version_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_dataset_versions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_observations_id_idx";
  ALTER TABLE "datasets" DROP COLUMN "current_version_id";
  ALTER TABLE "datasets" DROP COLUMN "license";
  ALTER TABLE "datasets_locales" DROP COLUMN "coverage";
  ALTER TABLE "datasets_locales" DROP COLUMN "limitations";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "dataset_versions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "observations_id";
  DROP TYPE "public"."enum_datasets_derived_kind";
  DROP TYPE "public"."enum_datasets_license";
  DROP TYPE "public"."enum_dataset_versions_status";`)
}
