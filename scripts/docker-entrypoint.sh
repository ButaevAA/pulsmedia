#!/bin/sh
# Docker runtime: migratsiyalar, keyin Next.js standalone server (docs/DEPLOY.md).
set -e
if [ "${PULS_SKIP_MIGRATIONS:-0}" != "1" ]; then
  node migrate.mjs
fi
exec node server.js
