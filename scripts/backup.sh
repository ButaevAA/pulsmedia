#!/bin/sh
# puls. zaxira nusxasi: PostgreSQL (pg_dump, custom format) + media volume (tar.gz).
# Har kecha cron orqali (docs/DEPLOY.md):
#   15 3 * * * cd /opt/puls && ./scripts/backup.sh >> /var/log/puls-backup.log 2>&1
#
# Sozlamalar (muhit o‘zgaruvchilari):
#   BACKUP_DIR        zaxiralar papkasi (standart: ./backups)
#   RETENTION_DAYS    necha kunlik zaxira saqlanadi (standart: 14)
#   BACKUP_MEDIA      1 — media volume ham arxivlanadi (standart: 1)
#   COMPOSE_FILE      compose fayli (standart: docker-compose.prod.yml)
set -eu

cd "$(dirname "$0")/.."
BACKUP_DIR=${BACKUP_DIR:-./backups}
RETENTION_DAYS=${RETENTION_DAYS:-14}
BACKUP_MEDIA=${BACKUP_MEDIA:-1}
COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml}
export COMPOSE_FILE

case "$RETENTION_DAYS" in
  '' | *[!0-9]*) echo "RETENTION_DAYS butun son bo‘lishi kerak" >&2; exit 1 ;;
esac

STAMP=$(date -u +%Y%m%d-%H%M%S)
mkdir -p "$BACKUP_DIR"
umask 077

echo "[$(date -u +%FT%TZ)] baza zaxirasi..."
DB_FILE="$BACKUP_DIR/db-$STAMP.dump"
# Parol konteyner ichidagi POSTGRES_* muhitidan olinadi; host’da alohida saqlanmaydi.
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner' > "$DB_FILE.tmp"
mv "$DB_FILE.tmp" "$DB_FILE"
echo "  $DB_FILE ($(du -h "$DB_FILE" | cut -f1))"

if [ "$BACKUP_MEDIA" = "1" ]; then
  echo "[$(date -u +%FT%TZ)] media zaxirasi..."
  MEDIA_FILE="$BACKUP_DIR/media-$STAMP.tar.gz"
  docker compose exec -T app tar -czf - -C /app media > "$MEDIA_FILE.tmp"
  mv "$MEDIA_FILE.tmp" "$MEDIA_FILE"
  echo "  $MEDIA_FILE ($(du -h "$MEDIA_FILE" | cut -f1))"
fi

# Muddati o‘tgan zaxiralar (faqat shu skript yaratgan nomlar, faqat BACKUP_DIR ichida).
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'media-*.tar.gz' \) -mtime +"$RETENTION_DAYS" -print -delete
echo "[$(date -u +%FT%TZ)] tayyor."
