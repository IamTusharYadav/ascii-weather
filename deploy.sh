#!/bin/sh
# Copies the app to the VPS. Caddy serves /var/www/weather straight from disk, so no reload is needed.
set -e
cd "$(dirname "$0")"
scp index.html manifest.json icon-180.png icon-192.png icon-512.png scriptable-widget.js root@116.203.82.136:/var/www/weather/
