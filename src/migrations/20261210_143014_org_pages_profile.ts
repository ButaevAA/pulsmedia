import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "organizations_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"article_id" integer,
  	"url" varchar
  );
  
  CREATE TABLE "organizations_products_locales" (
  	"name" varchar NOT NULL,
  	"category" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "organizations_datasets" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"dataset_key" varchar
  );
  
  CREATE TABLE "organizations_datasets_locales" (
  	"name" varchar NOT NULL,
  	"meta" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "organizations_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone,
  	"url" varchar
  );
  
  CREATE TABLE "organizations_documents_locales" (
  	"title" varchar NOT NULL,
  	"status" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "organizations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"topics_id" integer
  );
  
  CREATE TABLE "about_page_paragraphs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "about_page_paragraphs_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "about_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"show_founder" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "about_page_locales" (
  	"title" varchar NOT NULL,
  	"lead" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "premium_page_products" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "premium_page_products_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"link" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "premium_page_plans_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "premium_page_plans_features_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "premium_page_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"featured" boolean
  );
  
  CREATE TABLE "premium_page_plans_locales" (
  	"name" varchar NOT NULL,
  	"text" varchar,
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "premium_page_compare_rows_values" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "premium_page_compare_rows_values_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "premium_page_compare_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "premium_page_compare_rows_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "premium_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "premium_page_locales" (
  	"title" varchar NOT NULL,
  	"lead" varchar,
  	"products_title" varchar,
  	"plans_title" varchar,
  	"plans_lead" varchar,
  	"materials_title" varchar,
  	"compare_title" varchar,
  	"compare_first_column" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "organizations" ADD COLUMN "profile_updated_at" timestamp(3) with time zone;
  ALTER TABLE "organizations_locales" ADD COLUMN "description" varchar;
  ALTER TABLE "organizations_locales" ADD COLUMN "status" varchar;
  ALTER TABLE "organizations_products" ADD CONSTRAINT "organizations_products_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "organizations_products" ADD CONSTRAINT "organizations_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_products_locales" ADD CONSTRAINT "organizations_products_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_datasets" ADD CONSTRAINT "organizations_datasets_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_datasets_locales" ADD CONSTRAINT "organizations_datasets_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations_datasets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_documents" ADD CONSTRAINT "organizations_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_documents_locales" ADD CONSTRAINT "organizations_documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_rels" ADD CONSTRAINT "organizations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "organizations_rels" ADD CONSTRAINT "organizations_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_paragraphs" ADD CONSTRAINT "about_page_paragraphs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_paragraphs_locales" ADD CONSTRAINT "about_page_paragraphs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page_paragraphs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_locales" ADD CONSTRAINT "about_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_products" ADD CONSTRAINT "premium_page_products_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_products_locales" ADD CONSTRAINT "premium_page_products_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_plans_features" ADD CONSTRAINT "premium_page_plans_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_plans_features_locales" ADD CONSTRAINT "premium_page_plans_features_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_plans_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_plans" ADD CONSTRAINT "premium_page_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_plans_locales" ADD CONSTRAINT "premium_page_plans_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_compare_rows_values" ADD CONSTRAINT "premium_page_compare_rows_values_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_compare_rows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_compare_rows_values_locales" ADD CONSTRAINT "premium_page_compare_rows_values_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_compare_rows_values"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_compare_rows" ADD CONSTRAINT "premium_page_compare_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page_compare_rows_locales" ADD CONSTRAINT "premium_page_compare_rows_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page_compare_rows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "premium_page" ADD CONSTRAINT "premium_page_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "premium_page_locales" ADD CONSTRAINT "premium_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."premium_page"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "organizations_products_order_idx" ON "organizations_products" USING btree ("_order");
  CREATE INDEX "organizations_products_parent_id_idx" ON "organizations_products" USING btree ("_parent_id");
  CREATE INDEX "organizations_products_article_idx" ON "organizations_products" USING btree ("article_id");
  CREATE UNIQUE INDEX "organizations_products_locales_locale_parent_id_unique" ON "organizations_products_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "organizations_products_locales_parent_id_idx" ON "organizations_products_locales" USING btree ("_parent_id");
  CREATE INDEX "organizations_datasets_order_idx" ON "organizations_datasets" USING btree ("_order");
  CREATE INDEX "organizations_datasets_parent_id_idx" ON "organizations_datasets" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "organizations_datasets_locales_locale_parent_id_unique" ON "organizations_datasets_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "organizations_datasets_locales_parent_id_idx" ON "organizations_datasets_locales" USING btree ("_parent_id");
  CREATE INDEX "organizations_documents_order_idx" ON "organizations_documents" USING btree ("_order");
  CREATE INDEX "organizations_documents_parent_id_idx" ON "organizations_documents" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "organizations_documents_locales_locale_parent_id_unique" ON "organizations_documents_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "organizations_documents_locales_parent_id_idx" ON "organizations_documents_locales" USING btree ("_parent_id");
  CREATE INDEX "organizations_rels_order_idx" ON "organizations_rels" USING btree ("order");
  CREATE INDEX "organizations_rels_parent_idx" ON "organizations_rels" USING btree ("parent_id");
  CREATE INDEX "organizations_rels_path_idx" ON "organizations_rels" USING btree ("path");
  CREATE INDEX "organizations_rels_topics_id_idx" ON "organizations_rels" USING btree ("topics_id");
  CREATE INDEX "about_page_paragraphs_order_idx" ON "about_page_paragraphs" USING btree ("_order");
  CREATE INDEX "about_page_paragraphs_parent_id_idx" ON "about_page_paragraphs" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "about_page_paragraphs_locales_locale_parent_id_unique" ON "about_page_paragraphs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_page_paragraphs_locales_parent_id_idx" ON "about_page_paragraphs_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "about_page_locales_locale_parent_id_unique" ON "about_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_page_locales_parent_id_idx" ON "about_page_locales" USING btree ("_parent_id");
  CREATE INDEX "premium_page_products_order_idx" ON "premium_page_products" USING btree ("_order");
  CREATE INDEX "premium_page_products_parent_id_idx" ON "premium_page_products" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "premium_page_products_locales_locale_parent_id_unique" ON "premium_page_products_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "premium_page_products_locales_parent_id_idx" ON "premium_page_products_locales" USING btree ("_parent_id");
  CREATE INDEX "premium_page_plans_features_order_idx" ON "premium_page_plans_features" USING btree ("_order");
  CREATE INDEX "premium_page_plans_features_parent_id_idx" ON "premium_page_plans_features" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "premium_page_plans_features_locales_locale_parent_id_unique" ON "premium_page_plans_features_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "premium_page_plans_features_locales_parent_id_idx" ON "premium_page_plans_features_locales" USING btree ("_parent_id");
  CREATE INDEX "premium_page_plans_order_idx" ON "premium_page_plans" USING btree ("_order");
  CREATE INDEX "premium_page_plans_parent_id_idx" ON "premium_page_plans" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "premium_page_plans_locales_locale_parent_id_unique" ON "premium_page_plans_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "premium_page_plans_locales_parent_id_idx" ON "premium_page_plans_locales" USING btree ("_parent_id");
  CREATE INDEX "premium_page_compare_rows_values_order_idx" ON "premium_page_compare_rows_values" USING btree ("_order");
  CREATE INDEX "premium_page_compare_rows_values_parent_id_idx" ON "premium_page_compare_rows_values" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "premium_page_compare_rows_values_locales_locale_parent_id_un" ON "premium_page_compare_rows_values_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "premium_page_compare_rows_values_locales_parent_id_idx" ON "premium_page_compare_rows_values_locales" USING btree ("_parent_id");
  CREATE INDEX "premium_page_compare_rows_order_idx" ON "premium_page_compare_rows" USING btree ("_order");
  CREATE INDEX "premium_page_compare_rows_parent_id_idx" ON "premium_page_compare_rows" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "premium_page_compare_rows_locales_locale_parent_id_unique" ON "premium_page_compare_rows_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "premium_page_compare_rows_locales_parent_id_idx" ON "premium_page_compare_rows_locales" USING btree ("_parent_id");
  CREATE INDEX "premium_page_image_idx" ON "premium_page" USING btree ("image_id");
  CREATE UNIQUE INDEX "premium_page_locales_locale_parent_id_unique" ON "premium_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "premium_page_locales_parent_id_idx" ON "premium_page_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "organizations_products" CASCADE;
  DROP TABLE "organizations_products_locales" CASCADE;
  DROP TABLE "organizations_datasets" CASCADE;
  DROP TABLE "organizations_datasets_locales" CASCADE;
  DROP TABLE "organizations_documents" CASCADE;
  DROP TABLE "organizations_documents_locales" CASCADE;
  DROP TABLE "organizations_rels" CASCADE;
  DROP TABLE "about_page_paragraphs" CASCADE;
  DROP TABLE "about_page_paragraphs_locales" CASCADE;
  DROP TABLE "about_page" CASCADE;
  DROP TABLE "about_page_locales" CASCADE;
  DROP TABLE "premium_page_products" CASCADE;
  DROP TABLE "premium_page_products_locales" CASCADE;
  DROP TABLE "premium_page_plans_features" CASCADE;
  DROP TABLE "premium_page_plans_features_locales" CASCADE;
  DROP TABLE "premium_page_plans" CASCADE;
  DROP TABLE "premium_page_plans_locales" CASCADE;
  DROP TABLE "premium_page_compare_rows_values" CASCADE;
  DROP TABLE "premium_page_compare_rows_values_locales" CASCADE;
  DROP TABLE "premium_page_compare_rows" CASCADE;
  DROP TABLE "premium_page_compare_rows_locales" CASCADE;
  DROP TABLE "premium_page" CASCADE;
  DROP TABLE "premium_page_locales" CASCADE;
  ALTER TABLE "organizations" DROP COLUMN "profile_updated_at";
  ALTER TABLE "organizations_locales" DROP COLUMN "description";
  ALTER TABLE "organizations_locales" DROP COLUMN "status";`)
}
