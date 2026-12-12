import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Snapshot-only migratsiya (SQL yo‘q).
 *
 * 8-bosqichda `sources_facts` va `seo_geo_gate` parallel yaratildi, shuning uchun oxirgi
 * snapshot (seo_geo_gate.json) sources o‘zgarishlarini bilmaydi. Haqiqiy sxema o‘zgarishlari
 * o‘sha ikki migratsiyada. Bu fayl faqat to‘liq snapshot’ni (shu nomdagi .json) saqlaydi, toki
 * keyingi `migrate:create` ularni qayta yaratmasin.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
