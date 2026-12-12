import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * SEO sarlavha shablonlari V26 formatiga: '{name} — puls.' → '{name} | puls.'
 * (V26 setMeta: document.title = title + ' | puls.').
 * Faqat standart qiymatlar va o‘zgartirilmagan (standart) saqlangan qiymatlar yangilanadi; muharrir yozgan matnga tegilmaydi.
 * Tashkilot shabloni ru/en uchun o‘z tilida beriladi (standart o‘zbekcha matn u tillarda noto‘g‘ri edi).
 *
 * Eslatma: avtomatik generator 6-bosqichdagi parallel migratsiyalar (digests, datasets) jadvallarini ham qo‘shgan edi —
 * ular allaqachon 20261210_142909 va 20261210_142941 da yaratilgan, shu sabab bu yerdan olib tashlandi.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "site_settings_locales" ALTER COLUMN "section_title_template" SET DEFAULT '{name} | puls.';
  ALTER TABLE "site_settings_locales" ALTER COLUMN "topic_title_template" SET DEFAULT '{name} | puls.';
  ALTER TABLE "site_settings_locales" ALTER COLUMN "organization_title_template" SET DEFAULT '{name} yangiliklari | puls.';
  ALTER TABLE "site_settings_locales" ALTER COLUMN "author_title_template" SET DEFAULT '{name} | puls.';
  UPDATE "site_settings_locales" SET "section_title_template" = '{name} | puls.' WHERE "section_title_template" = '{name} — puls.';
  UPDATE "site_settings_locales" SET "topic_title_template" = '{name} | puls.' WHERE "topic_title_template" = '{name} — puls.';
  UPDATE "site_settings_locales" SET "author_title_template" = '{name} | puls.' WHERE "author_title_template" = '{name} — puls.';
  UPDATE "site_settings_locales" SET "organization_title_template" = CASE "_locale"
      WHEN 'ru' THEN '{name}: новости | puls.'
      WHEN 'en' THEN '{name} news | puls.'
      ELSE '{name} yangiliklari | puls.' END
    WHERE "organization_title_template" = '{name} yangiliklari — puls.';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "site_settings_locales" ALTER COLUMN "section_title_template" SET DEFAULT '{name} — puls.';
  ALTER TABLE "site_settings_locales" ALTER COLUMN "topic_title_template" SET DEFAULT '{name} — puls.';
  ALTER TABLE "site_settings_locales" ALTER COLUMN "organization_title_template" SET DEFAULT '{name} yangiliklari — puls.';
  ALTER TABLE "site_settings_locales" ALTER COLUMN "author_title_template" SET DEFAULT '{name} — puls.';
  UPDATE "site_settings_locales" SET "section_title_template" = '{name} — puls.' WHERE "section_title_template" = '{name} | puls.';
  UPDATE "site_settings_locales" SET "topic_title_template" = '{name} — puls.' WHERE "topic_title_template" = '{name} | puls.';
  UPDATE "site_settings_locales" SET "author_title_template" = '{name} — puls.' WHERE "author_title_template" = '{name} | puls.';
  UPDATE "site_settings_locales" SET "organization_title_template" = '{name} yangiliklari — puls.'
    WHERE "organization_title_template" IN ('{name} yangiliklari | puls.', '{name}: новости | puls.', '{name} news | puls.');`)
}
