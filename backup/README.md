# Backupstrategie

## 1. Doel

Voor dit DevOps-project werd een backupscript ontwikkeld om belangrijke gegevens van de Docker-omgeving veilig te bewaren. Zo kunnen databases en configuratiegegevens hersteld worden wanneer er gegevens verloren gaan.

## 2. Wat wordt geback-upt?

Het script `backup/scripts/backup.sh` maakt backups van:

- **PostgreSQL:** alle databases en gebruikersrollen via `pg_dumpall`.
- **Authentik:** de volumes `authentik_media` en `authentik_templates`.
- **Uptime Kuma:** de configuratie en SQLite-database.

De backupbestanden worden opgeslagen in de map `backup/` en krijgen automatisch een datum- en tijdstempel. Backups ouder dan 14 dagen worden automatisch opgeruimd.

## 3. Backup uitvoeren

Het script wordt vanuit de hoofdmap van het project uitgevoerd met:

```bash
bash backup/scripts/backup.sh
```

Tijdens de backup wordt Uptime Kuma tijdelijk gestopt om de gegevens consistent te archiveren. Daarna wordt de container opnieuw gestart.

## 4. Restoretests

Op 6 december 2026 werden twee restoretests uitgevoerd.

**PostgreSQL**

De databasebackup werd hersteld in een tijdelijke PostgreSQL-container. De databases en gebruikersrollen waren aanwezig. Ook de tabel `studenten` en de opgeslagen gegevens konden succesvol opgevraagd worden.

**Uptime Kuma**

De backup werd uitgepakt in een tijdelijk Docker-volume. De SQLite-database gaf bij de integriteitscontrole `ok` terug. Ook de configuratie van alle vijf monitors was aanwezig.

De gegevensintegriteit werd gecontroleerd, maar een volledige herstart van Uptime Kuma vanuit het herstelde volume werd nog niet getest.

## 5. Beveiliging en toekomstige verbeteringen

De daadwerkelijke backupbestanden worden niet naar GitHub gepusht, omdat ze gevoelige gegevens kunnen bevatten. Hiervoor worden de bestandstypes `.sql` en `.tar.gz` uitgesloten via `.gitignore`.

De backups worden momenteel lokaal opgeslagen. Bij de overstap naar een VPS willen we de volgende verbeteringen uitvoeren:

- Backups automatisch laten uitvoeren via een Linux-planning (cron).
- Een externe opslaglocatie voorzien.
- Het backupscript aanpassen aan Linux.
- Regelmatig volledige restoretests uitvoeren.