#!/bin/sh
set -eu

cd /var/www/html

if [ -z "${APP_KEY:-}" ]; then
    echo "APP_KEY must be set in the hosting service environment." >&2
    exit 1
fi

mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs database
chown -R www-data:www-data storage bootstrap/cache database

php artisan migrate --force
php artisan db:seed --force
php artisan hecampus:bootstrap-admin
php artisan config:cache

exec apache2-foreground
