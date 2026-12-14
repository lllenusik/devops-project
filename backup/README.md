# Backupstrategie

## 1. Doel

Voor dit DevOps-project werd een backupscript ontwikkeld om belangrijke gegevens van de Docker-omgeving te bewaren en gegevensverlies te beperken.

## 2. Wat wordt geback-upt?

Het script `backup/scripts/backup.sh` maakt backups van:

- **PostgreSQL:** alle databases en gebruikersrollen via `pg_dumpall`.
- **Authentik:** de volumes `authentik_media` en `authentik_templates`.
- **Uptime Kuma:** configuratie en SQLite-database.
- **Nextcloud:** de bestanden en configuratie in het Nextcloud-volume.
- **Traefik:** de opgeslagen TLS-certificaten.

De backupbestanden krijgen automatisch een datum- en tijdstempel. Backups ouder dan 14 dagen worden automatisch verwijderd.

## 3. Automatische uitvoering

Het script wordt dagelijks uitgevoerd via cron op de Linux-server.

De geplande uitvoering gebeurt om 21:00 UTC.

## 4. Backup uitvoeren

Een backup kan ook manueel vanuit de hoofdmap van het project gestart worden:

    bash backup/scripts/backup.sh

Tijdens de backup worden Nextcloud en Uptime Kuma tijdelijk gestopt om consistente gegevens te archiveren. Daarna worden de services opnieuw gestart.

## 5. Restoretests

Er werden restoretests uitgevoerd voor PostgreSQL en Uptime Kuma.

- **PostgreSQL:** de databasebackup werd hersteld in een tijdelijke PostgreSQL-container. De databases, gebruikersrollen en opgeslagen gegevens konden gecontroleerd worden.
- **Uptime Kuma:** de backup werd uitgepakt in een tijdelijk Docker-volume. De SQLite-integriteitscontrole gaf `ok` terug en de configuratie van de vijf monitors was aanwezig.

Een volledige hersteltest van alle services werd nog niet uitgevoerd.

## 6. Beveiliging en beperkingen

De backupbestanden worden niet opgenomen in de GitHub-repository omdat ze gevoelige gegevens kunnen bevatten.

De backupmap heeft beperkte toegangsrechten. SQL-bestanden en archieven worden met beperkte bestandsrechten opgeslagen.

De backups worden op dezelfde server bewaard. Bij verlies van de volledige server kunnen deze backups dus eveneens verloren gaan. Externe opslag en encryptie zijn mogelijke verbeteringen.
