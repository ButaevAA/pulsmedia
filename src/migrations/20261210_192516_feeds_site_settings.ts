import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Faqat feeds o‘zgarishi: Sayt sozlamalari → indekslash o‘chirgichi (standart: o‘chiq).
// (migrate:create parallel tarmoqlardagi digests/datasets jadvallarini ham qo‘shgan edi; ular o‘z migratsiyalarida bor, shuning uchun olib tashlandi.)
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "indexing_enabled" boolean DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "indexing_enabled";`)
}
