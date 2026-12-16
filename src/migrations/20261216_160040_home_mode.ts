import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_homepage_mode" AS ENUM('auto', 'manual');
  CREATE TYPE "public"."enum__homepage_v_version_mode" AS ENUM('auto', 'manual');
  ALTER TABLE "homepage" ADD COLUMN "mode" "enum_homepage_mode" DEFAULT 'auto';
  ALTER TABLE "_homepage_v" ADD COLUMN "version_mode" "enum__homepage_v_version_mode" DEFAULT 'auto';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" DROP COLUMN "mode";
  ALTER TABLE "_homepage_v" DROP COLUMN "version_mode";
  DROP TYPE "public"."enum_homepage_mode";
  DROP TYPE "public"."enum__homepage_v_version_mode";`)
}
