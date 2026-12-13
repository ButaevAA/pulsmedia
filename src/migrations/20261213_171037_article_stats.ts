import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Maqola statistikasi (admin “Statistika”, 1-faza): analytics-daily metrikalariga 5 ta yangi qiymat. */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_analytics_daily_metric" ADD VALUE 'article_landing';
  ALTER TYPE "public"."enum_analytics_daily_metric" ADD VALUE 'article_cta_view';
  ALTER TYPE "public"."enum_analytics_daily_metric" ADD VALUE 'article_cta_click';
  ALTER TYPE "public"."enum_analytics_daily_metric" ADD VALUE 'share_click';
  ALTER TYPE "public"."enum_analytics_daily_metric" ADD VALUE 'read_complete';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "analytics_daily" ALTER COLUMN "metric" SET DATA TYPE text;
  DELETE FROM "analytics_daily" WHERE "metric" IN ('article_landing', 'article_cta_view', 'article_cta_click', 'share_click', 'read_complete');
  DROP TYPE "public"."enum_analytics_daily_metric";
  CREATE TYPE "public"."enum_analytics_daily_metric" AS ENUM('pageview', 'landing', 'cta_view', 'cta_click', 'rec_click', 'markdown_fetch', 'api_request', 'crawl');
  ALTER TABLE "analytics_daily" ALTER COLUMN "metric" SET DATA TYPE "public"."enum_analytics_daily_metric" USING "metric"::"public"."enum_analytics_daily_metric";`)
}
