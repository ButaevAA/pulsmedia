import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "authors_expertise_locales" ALTER COLUMN "label" DROP NOT NULL;
  ALTER TABLE "authors_facts_locales" ALTER COLUMN "text" DROP NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "authors_expertise_locales" ALTER COLUMN "label" SET NOT NULL;
  ALTER TABLE "authors_facts_locales" ALTER COLUMN "text" SET NOT NULL;`)
}
