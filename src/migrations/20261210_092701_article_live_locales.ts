import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_articles_live_locales" AS ENUM('uz', 'ru', 'en');
  CREATE TYPE "public"."enum__articles_v_version_live_locales" AS ENUM('uz', 'ru', 'en');
  CREATE TABLE "articles_live_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_articles_live_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_articles_v_version_live_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__articles_v_version_live_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "articles_live_locales" ADD CONSTRAINT "articles_live_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_version_live_locales" ADD CONSTRAINT "_articles_v_version_live_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "articles_live_locales_order_idx" ON "articles_live_locales" USING btree ("order");
  CREATE INDEX "articles_live_locales_parent_idx" ON "articles_live_locales" USING btree ("parent_id");
  CREATE INDEX "articles_live_locales_value_idx" ON "articles_live_locales" USING btree ("value");
  CREATE INDEX "_articles_v_version_live_locales_order_idx" ON "_articles_v_version_live_locales" USING btree ("order");
  CREATE INDEX "_articles_v_version_live_locales_parent_idx" ON "_articles_v_version_live_locales" USING btree ("parent_id");
  CREATE INDEX "_articles_v_version_live_locales_value_idx" ON "_articles_v_version_live_locales" USING btree ("value");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "articles_live_locales" CASCADE;
  DROP TABLE "_articles_v_version_live_locales" CASCADE;
  DROP TYPE "public"."enum_articles_live_locales";
  DROP TYPE "public"."enum__articles_v_version_live_locales";`)
}
