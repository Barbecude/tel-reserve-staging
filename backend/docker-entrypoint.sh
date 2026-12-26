#!/usr/bin/env bash
set -e

php artisan storage:link || true
php artisan config:clear || true
php artisan migrate --force || true

if [ "${QUEUE_CONNECTION}" = "rabbitmq" ] || [ "${QUEUE_CONNECTION}" = "database" ]; then
  php artisan queue:work --sleep=3 --tries=3 --timeout=60 &
fi

exec php artisan serve --host=0.0.0.0 --port="${PORT:-8001}"
