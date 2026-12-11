#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=authentik_password="$AUTHENTIK_POSTGRESQL__PASSWORD" <<'SQL'
CREATE USER authentik WITH PASSWORD :'authentik_password';
CREATE DATABASE authentik OWNER authentik;
SQL

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=nextcloud_password="$NEXTCLOUD_DB_PASSWORD" <<'SQL'
CREATE USER nextcloud WITH PASSWORD :'nextcloud_password';
CREATE DATABASE nextcloud OWNER nextcloud;
SQL
