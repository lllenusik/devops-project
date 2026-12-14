# DevOps-project — Installatiehandleiding

Deze README beschrijft de manuele configuratiestappen die nodig zijn om het DevOps-project op te zetten en te beheren.

## 1. Omgevingsvariabelen

Maak in de hoofdmap een `.env`-bestand op basis van het meegeleverde voorbeeldbestand:

```bash
cp .env.example .env
chmod 600 .env
```

Vul de volgende variabelen in:
| Variabele | Beschrijving |
|---|---|
| `DB_PASSWORD` | Wachtwoord voor de Game Tracker-databank |
| `AUTHENTIK_POSTGRESQL__PASSWORD` | Wachtwoord voor de Authentik-databank |
| `AUTHENTIK_SECRET_KEY` | Geheime sleutel van Authentik |
| `NEXTCLOUD_DB_PASSWORD` | Wachtwoord voor de Nextcloud-databank |
| `RAWG_API_KEY` | API-sleutel voor RAWG |

Gebruik sterke, unieke waarden. Het .env-bestand bevat gevoelige gegevens en mag nooit naar GitHub gepusht worden. Het bestand is daarom opgenomen in .gitignore.

## 2. Docker-netwerken en volumes

Maak vóór het starten van de containers de twee externe Docker-netwerken aan:

```bash
docker network create proxy
docker network create backend
```
Maak vervolgens de drie externe Docker-volumes aan:
```bash
docker volume create postgres_data
docker volume create authentik_media
docker volume create authentik_templates
```

De overige volumes worden automatisch door Docker Compose aangemaakt.

Opmerking: Bij een bestaande installatie of migratie moeten de gegevens van de databank en toepassingen ook vanuit back-ups hersteld worden. Het aanmaken van lege volumes herstelt geen bestaande gegevens.

## 3. Docker Compose starten

Voer de volgende commando's uit vanuit de hoofdmap van het project.

Controleer eerst de configuratie:

```bash
docker compose --env-file .env config
```

Bouw de Docker-images en start alle diensten:

```bash
docker compose --env-file .env up -d --build
```

Controleer of de containers actief zijn:

```bash
docker compose --env-file .env ps
```

Bekijk de logs van de diensten:

```bash
docker compose --env-file .env logs -f
```

Om de diensten te stoppen:

```bash
docker compose --env-file .env down
```

De persistente Docker-volumes worden bij het uitvoeren van `docker compose down` niet verwijderd.

## 4. Manuele serverconfiguratie

Naast Docker Compose zijn er enkele instellingen nodig op de server en bij de externe diensten.

- **Azure:** een virtuele machine met Ubuntu 24.04 en een publiek IP-adres.
- **Firewall:** TCP-poorten 22 (SSH), 80 (HTTP) en 443 (HTTPS) moeten toegelaten zijn in Azure en UFW.
- **SSH:** toegang via SSH-sleutels; aanmelden met wachtwoorden is uitgeschakeld.
- **DNS:** de gebruikte subdomeinen moeten naar het publieke IP-adres van de Azure VM verwijzen.
- **Traefik:** verzorgt de reverse proxy en de HTTPS-certificaten via Let's Encrypt.
- **GitHub Actions:** voor automatische deployment is een geconfigureerde self-hosted runner op de server nodig.

Deze instellingen zijn al uitgevoerd voor de huidige live-implementatie.

## 5. Toegang tot de applicaties

De live-implementatie is bereikbaar via de volgende URL's:

| Applicatie | URL |
|---|---|
| Projectdashboard | https://www.olena-husieva.dev |
| Game Tracker | https://tracker.olena-husieva.dev |
| Authentik | https://auth.olena-husieva.dev |
| Nextcloud | https://cloud.olena-husieva.dev |
| Uptime Kuma-statuspagina | https://status.olena-husieva.dev/status/devops |
| Backrest | https://backrest.olena-husieva.dev |

Voor de leerkracht zijn demo-accounts aangemaakt:

- **Authentik / Game Tracker:** gebruikersnaam `Nys_Vincent`.
- **Nextcloud:** gebruikersnaam `Nys_Vincent`.
- **Uptime Kuma:** de publieke statuspagina is zonder aanmelden toegankelijk.

De wachtwoorden worden afzonderlijk aan de leerkracht bezorgd. Ze worden niet opgeslagen in deze repository.
