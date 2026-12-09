import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "articles_related" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"article_id" integer
  );
  
  CREATE TABLE "articles_related_locales" (
  	"reason" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_articles_v_version_related" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"article_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_articles_v_version_related_locales" (
  	"reason" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "articles" ADD COLUMN "reading_time_override" numeric;
  ALTER TABLE "_articles_v" ADD COLUMN "version_reading_time_override" numeric;
  ALTER TABLE "articles_related" ADD CONSTRAINT "articles_related_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles_related" ADD CONSTRAINT "articles_related_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_related_locales" ADD CONSTRAINT "articles_related_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."articles_related"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_related" ADD CONSTRAINT "_articles_v_version_related_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v_version_related" ADD CONSTRAINT "_articles_v_version_related_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_related_locales" ADD CONSTRAINT "_articles_v_version_related_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_articles_v_version_related"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_related_order_idx" ON "articles_related" USING btree ("_order");
  CREATE INDEX "articles_related_parent_id_idx" ON "articles_related" USING btree ("_parent_id");
  CREATE INDEX "articles_related_article_idx" ON "articles_related" USING btree ("article_id");
  CREATE UNIQUE INDEX "articles_related_locales_locale_parent_id_unique" ON "articles_related_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "articles_related_locales_parent_id_idx" ON "articles_related_locales" USING btree ("_parent_id");
  CREATE INDEX "_articles_v_version_related_order_idx" ON "_articles_v_version_related" USING btree ("_order");
  CREATE INDEX "_articles_v_version_related_parent_id_idx" ON "_articles_v_version_related" USING btree ("_parent_id");
  CREATE INDEX "_articles_v_version_related_article_idx" ON "_articles_v_version_related" USING btree ("article_id");
  CREATE UNIQUE INDEX "_articles_v_version_related_locales_locale_parent_id_unique" ON "_articles_v_version_related_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_articles_v_version_related_locales_parent_id_idx" ON "_articles_v_version_related_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "articles_related" CASCADE;
  DROP TABLE "articles_related_locales" CASCADE;
  DROP TABLE "_articles_v_version_related" CASCADE;
  DROP TABLE "_articles_v_version_related_locales" CASCADE;
  ALTER TABLE "articles" DROP COLUMN "reading_time_override";
  ALTER TABLE "_articles_v" DROP COLUMN "version_reading_time_override";`)
}
