#!/bin/bash

# Ga naar de hoofdmap van het DevOps-project
cd "$(dirname "$0")/../.." || exit 1

# Maak een unieke datum en tijd voor de backupbestanden
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Map waarin de backups worden opgeslagen
BACKUP_DIR="backup"

echo "=================================="
echo "DevOps project backup gestart"
echo "Datum: $(date)"
echo "=================================="

echo ""
echo "[1/4] PostgreSQL backup maken..."

if docker exec database pg_dumpall -U devops > "$BACKUP_DIR/postgres-$TIMESTAMP.sql"; then
    echo "PostgreSQL backup succesvol aangemaakt."
else
    echo "FOUT: PostgreSQL backup mislukt!"
    rm -f "$BACKUP_DIR/postgres-$TIMESTAMP.sql"
    exit 1
fi
echo ""
echo "[2/4] Authentik volumes back-uppen..."

for VOLUME in authentik_media authentik_templates; do
    echo "Backup maken van volume: $VOLUME"

    if MSYS_NO_PATHCONV=1 docker run --rm \
        -v "$VOLUME:/source:ro" \
        -v "$(pwd -W)/$BACKUP_DIR:/backup" \
        alpine:3.22 \
        tar -czf "/backup/$VOLUME-$TIMESTAMP.tar.gz" -C /source .; then

        echo "Volume $VOLUME succesvol geback-upt."
    else
        echo "FOUT: Backup van $VOLUME mislukt!"
        exit 1
    fi
done

# Bij een fout Uptime Kuma opnieuw starten als het gestopt was
KUMA_STOPPED=0

restart_uptime_kuma() {
    if [ "$KUMA_STOPPED" -eq 1 ]; then
        echo "Uptime Kuma opnieuw starten..."
        docker compose --env-file .env start uptime-kuma
    fi
}

trap restart_uptime_kuma EXIT

echo ""
echo "[3/4] Uptime Kuma back-uppen..."

if docker compose --env-file .env stop uptime-kuma; then
    KUMA_STOPPED=1
else
    echo "FOUT: Uptime Kuma kon niet gestopt worden!"
    exit 1
fi

if MSYS_NO_PATHCONV=1 docker run --rm \
    -v devops-project_uptime_kuma_data:/source:ro \
    -v "$(pwd -W)/$BACKUP_DIR:/backup" \
    alpine:3.22 \
    tar -czf "/backup/uptime_kuma-$TIMESTAMP.tar.gz" -C /source .; then

    echo "Uptime Kuma backup succesvol aangemaakt."
else
    echo "FOUT: Uptime Kuma backup mislukt!"
    exit 1
fi

if docker compose --env-file .env start uptime-kuma; then
    KUMA_STOPPED=0
    echo "Uptime Kuma opnieuw gestart."
else
    echo "FOUT: Uptime Kuma kon niet opnieuw gestart worden!"
    exit 1
fi

echo ""
echo "[4/4] Oude backups opruimen..."

find "$BACKUP_DIR" -type f \
    \( -name "postgres-*.sql" \
    -o -name "authentik_media-*.tar.gz" \
    -o -name "authentik_templates-*.tar.gz" \
    -o -name "uptime_kuma-*.tar.gz" \) \
    -mtime +14 -delete

echo "Backups ouder dan 14 dagen zijn opgeruimd."

echo ""
echo "=================================="
echo "Backup succesvol afgerond!"
echo "=================================="