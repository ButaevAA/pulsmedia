import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Snapshot-only migratsiya (SQL yo‘q).
 *
 * 9-bosqichda kb_entities, kb_pages, kb_products va kb_regs parallel yaratildi, shuning uchun oxirgi
 * snapshot boshqa parallel o‘zgarishlarni bilmaydi. Haqiqiy sxema o‘zgarishlari
 * o‘sha migratsiyalarda. Bu fayl faqat to‘liq snapshot’ni (shu nomdagi .json) saqlaydi, toki
 * keyingi `migrate:create` ularni qayta yaratmasin.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
