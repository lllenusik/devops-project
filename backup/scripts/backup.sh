#!/bin/bash
set -Eeuo pipefail

# Projectmap bepalen
PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$PROJECT_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="$PROJECT_DIR/backup"

KUMA_STOPPED=0
NEXTCLOUD_STOPPED=0

# Controleren of configuratie en backupmap bestaan
if [ ! -f .env ]; then
    echo "FOUT: .env-bestand ontbreekt!"
    exit 1
fi

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

# Services opnieuw starten bij afsluiten
restart_services() {
    echo ""
    echo "Controleren of services opnieuw gestart moeten worden..."

    if [ "$KUMA_STOPPED" -eq 1 ]; then
        docker compose --env-file .env start uptime-kuma || \
            echo "WAARSCHUWING: Uptime Kuma kon niet starten."
    fi

    if [ "$NEXTCLOUD_STOPPED" -eq 1 ]; then
        docker compose --env-file .env start nextcloud || \
            echo "WAARSCHUWING: Nextcloud kon niet starten."
    fi
}

trap restart_services EXIT

# Docker-volume back-uppen
backup_volume() {
    local VOLUME="$1"
    local ARCHIVE="$2"

    echo "Backup maken van $VOLUME..."

    docker volume inspect "$VOLUME" >/dev/null

    docker run --rm \
        --mount "type=volume,source=$VOLUME,target=/source,readonly" \
        --mount "type=bind,source=$BACKUP_DIR,target=/backup" \
        -e HOST_UID="$(id -u)" \
        -e HOST_GID="$(id -g)" \
        alpine:3.22 \
        sh -c '
            set -e
            tar -czf "/backup/$1" -C /source .
            chown "$HOST_UID:$HOST_GID" "/backup/$1"
            chmod 600 "/backup/$1"
        ' sh "$ARCHIVE"

    test -s "$BACKUP_DIR/$ARCHIVE"
    tar -tzf "$BACKUP_DIR/$ARCHIVE" >/dev/null

    echo "Backup succesvol: $ARCHIVE"
}

echo ""
echo "=================================="
echo "DevOps backup gestart"
echo "Datum: $(date)"
echo "=================================="

# 1. Nextcloud stoppen
echo ""
echo "[1/6] Nextcloud tijdelijk stoppen..."

docker compose --env-file .env stop nextcloud
NEXTCLOUD_STOPPED=1

# 2. PostgreSQL backup
echo ""
echo "[2/6] PostgreSQL backup maken..."

docker exec database pg_dumpall -U devops \
    > "$BACKUP_DIR/postgres-$TIMESTAMP.sql"

test -s "$BACKUP_DIR/postgres-$TIMESTAMP.sql"
chmod 600 "$BACKUP_DIR/postgres-$TIMESTAMP.sql"

# 3. Authentik volumes
echo ""
echo "[3/6] Authentik back-uppen..."

backup_volume authentik_media "authentik_media-$TIMESTAMP.tar.gz"
backup_volume authentik_templates "authentik_templates-$TIMESTAMP.tar.gz"

# 4. Uptime Kuma stoppen en back-uppen
echo ""
echo "[4/6] Uptime Kuma back-uppen..."

docker compose --env-file .env stop uptime-kuma
KUMA_STOPPED=1

backup_volume \
    devops-project_uptime_kuma_data \
    "uptime_kuma-$TIMESTAMP.tar.gz"

docker compose --env-file .env start uptime-kuma
KUMA_STOPPED=0

# 5. Nextcloud en Traefik back-uppen
echo ""
echo "[5/6] Nextcloud en Traefik back-uppen..."

backup_volume \
    devops-project_nextcloud_html \
    "nextcloud_html-$TIMESTAMP.tar.gz"

docker compose --env-file .env start nextcloud
NEXTCLOUD_STOPPED=0

backup_volume \
    devops-project_traefik_certs \
    "traefik_certs-$TIMESTAMP.tar.gz"

# 6. Oude backups verwijderen
echo ""
echo "[6/6] Oude backups opruimen..."

find "$BACKUP_DIR" -type f \
    \( -name "postgres-*.sql" \
    -o -name "authentik_media-*.tar.gz" \
    -o -name "authentik_templates-*.tar.gz" \
    -o -name "uptime_kuma-*.tar.gz" \
    -o -name "nextcloud_html-*.tar.gz" \
    -o -name "traefik_certs-*.tar.gz" \) \
    -mtime +14 -delete

echo ""
echo "=================================="
echo "Backup succesvol afgerond!"
echo "=================================="
