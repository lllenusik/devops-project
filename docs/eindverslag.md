# DevOps Project — Eindverslag

**Student:** Olena Husieva  
**Opleiding:** Toegepaste Informatica — Cybersecurity  
**Academiejaar:** 2026–2027  
**Datum:** December 2026

---

## 1. Inleiding

Voor dit project werd een self-hosted infrastructuur opgebouwd en beheerd op een virtuele machine in Microsoft Azure.

Het doel was om verschillende applicaties en diensten zelfstandig te hosten, deze via een beveiligde HTTPS-verbinding publiek beschikbaar te maken en de infrastructuur centraal te beheren.

De infrastructuur maakt gebruik van Docker en Docker Compose. Traefik verzorgt de reverse proxy en het HTTPS-verkeer. Authentik wordt ingezet voor centrale authenticatie bij de daarvoor geconfigureerde diensten.

Naast de applicaties werden ook monitoring, back-ups, automatische deployment en beveiligingsmaatregelen geïmplementeerd.

## 2. Projectdoelstellingen

De infrastructuur werd opgebouwd om aan de volgende doelstellingen te voldoen:

- Minstens acht containers self-hosten.
- Publieke toegang voorzien via HTTPS.
- Traefik gebruiken als reverse proxy voor meerdere diensten.
- Een statische setup- en overzichtspagina aanbieden.
- Authenticatie voorzien voor beveiligde diensten.
- Een applicatie met een PostgreSQL-database hosten.
- Monitoring en back-ups configureren.
- De deployment en gezondheid van diensten automatiseren.

## 3. Architectuur en infrastructuur

### 3.1 Microsoft Azure

De infrastructuur draait op een virtuele machine in Microsoft Azure.

De gebruikte configuratie:
- **VM-naam:** vm-devops-server
- **Besturingssysteem:** Ubuntu 24.04 LTS
- **Virtuele-machinesize:** Standard_B2s_v2
- **Locatie:** Sweden Central
- **Beheeraccount:** azureuser

De VM vormt het centrale hostplatform voor alle Docker-containers.

### 3.2 Domeinnaam en DNS

Voor de publieke toegang werd een eigen domeinnaam gebruikt: `olena-husieva.dev`.

De verschillende diensten zijn bereikbaar via afzonderlijke subdomeinen:

| Dienst | Subdomein |
|---|---|
| Setup-pagina | www.olena-husieva.dev |
| Authentik | auth.olena-husieva.dev |
| Game Tracker | tracker.olena-husieva.dev |
| Uptime Kuma | status.olena-husieva.dev |
| Backrest | backrest.olena-husieva.dev |
| Nextcloud | cloud.olena-husieva.dev |

### 3.3 Docker en Docker Compose

Docker wordt gebruikt om de applicaties en infrastructuurdiensten geïsoleerd uit te voeren.

Docker Compose beheert de configuratie, netwerken, volumes, healthchecks en onderlinge afhankelijkheden van de containers.

In totaal werden tien containers geconfigureerd:

| Container | Functie |
|---|---|
| Traefik | Reverse proxy en HTTPS |
| Authentik Server | Authenticatie |
| Authentik Worker | Achtergrondtaken van Authentik |
| PostgreSQL | Relationele database |
| Game Tracker Backend | API en backendlogica |
| Game Tracker Frontend | Webinterface |
| Nextcloud | Bestandsopslag en samenwerking |
| Uptime Kuma | Monitoring |
| Backrest | Back-upbeheer |
| Website | Statische overzichtspagina |

### 3.4 Docker-netwerken

Er werden twee afzonderlijke Docker-netwerken gebruikt:

- **proxy:** voor communicatie tussen Traefik en publiek bereikbare diensten.
- **backend:** voor interne communicatie tussen applicaties en de database.

Deze scheiding beperkt onnodige rechtstreekse netwerktoegang. De PostgreSQL-database wordt niet rechtstreeks publiek aangeboden.

## 4. Netwerkbeveiliging en firewall

### 4.1 Azure Network Security Group

De Azure VM wordt beschermd door een Network Security Group (NSG). Deze bepaalt welk inkomend netwerkverkeer de virtuele machine mag bereiken.

De volgende inkomende poorten werden toegestaan:

| Poort | Protocol | Doel |
|---|---|---|
| 22 | TCP | SSH-beheer |
| 80 | TCP | HTTP-verkeer en HTTPS-redirect |
| 443 | TCP | Beveiligd HTTPS-verkeer |

Andere inkomende verbindingen worden door de standaardregels geblokkeerd.

### 4.2 UFW-firewall

Naast de Azure Network Security Group werd ook UFW (Uncomplicated Firewall) op Ubuntu geconfigureerd.

De standaardinstellingen zijn:
- Inkomend verkeer standaard weigeren.
- Uitgaand verkeer standaard toestaan.
- Gerouteerd verkeer standaard weigeren.

Alleen de noodzakelijke poorten 22, 80 en 443 zijn toegestaan.

Hierdoor wordt de beveiliging op twee niveaus toegepast: zowel in Azure als op de virtuele machine zelf.

### 4.3 SSH-beveiliging

De SSH-configuratie werd aangescherpt:
- Rechtstreeks aanmelden als root is uitgeschakeld.
- Aanmelden met wachtwoorden is uitgeschakeld.
- Publieke-sleutelauthenticatie is ingeschakeld.
- Het maximaal aantal authenticatiepogingen is beperkt tot drie.
- X11-forwarding is uitgeschakeld.

Hierdoor wordt SSH-toegang beperkt tot gebruikers die over een geldige SSH-sleutel beschikken.

## 5. Traefik en HTTPS

### 5.1 Reverse proxy

Traefik v3.6 wordt gebruikt als reverse proxy. Inkomend webverkeer komt eerst bij Traefik terecht, waarna het op basis van de aangevraagde domeinnaam naar de juiste Docker-service wordt doorgestuurd.

Hierdoor hoeven de afzonderlijke applicaties niet rechtstreeks aan het internet blootgesteld te worden.

### 5.2 HTTPS en Let's Encrypt
Publieke diensten zijn bereikbaar via HTTPS. Traefik gebruikt Let's Encrypt om TLS-certificaten aan te vragen en te beheren.

De certificaten zorgen ervoor dat het verkeer tussen de bezoeker en de server versleuteld wordt.

HTTP-verkeer wordt via de daarvoor ingestelde router naar HTTPS doorgestuurd.

### 5.3 Publieke diensten

De volgende diensten werden via Traefik beschikbaar gemaakt:

- Statische setup-pagina.
- Authentik.
- Game Tracker.
- Uptime Kuma.
- Backrest.
- Nextcloud.

De HTTPS-verbindingen werden getest met `curl`. Voor alle zes domeinen slaagde de TLS-certificaatcontrole.

## 6. Authentik en gebruikersbeheer

### 6.1 Centrale authenticatie

Authentik wordt gebruikt als identity provider voor de diensten waarvoor centrale authenticatie werd ingesteld.

Wanneer een gebruiker een beveiligde toepassing opent, wordt die indien nodig doorgestuurd naar de Authentik-inlogpagina.

Na een succesvolle aanmelding krijgt de gebruiker toegang tot de toepassing waarvoor die gemachtigd is.

### 6.2 Forward Authentication

Traefik gebruikt Authentik via een ForwardAuth-middleware.

Hierdoor kan Traefik eerst bij Authentik controleren of een bezoeker aangemeld is voordat het verzoek naar een beveiligde toepassing wordt doorgestuurd.

Dit zorgt voor een centrale plaats waar de toegang tot verschillende toepassingen gecontroleerd wordt.

### 6.3 Demo-account voor de leerkracht

Voor de demonstratie werd een afzonderlijk gebruikersaccount voor de leerkracht aangemaakt.

Dit account werd getest met de volgende toepassingen:
- De statische setup-pagina.
- Game Tracker.

De leerkracht kan binnen Game Tracker games bekijken en beheren en speelsessies registreren.

Nextcloud gebruikt daarnaast eigen gebruikersauthenticatie. Hiervoor werd een afzonderlijk Nextcloud-account aangemaakt met standaardgebruikersrechten.

Uptime Kuma en Backrest gebruiken eveneens hun eigen aanmeldmechanismen. Voor Uptime Kuma werd een publieke, alleen-lezen statuspagina voorzien, zodat de leerkracht de beschikbaarheid van de diensten kan bekijken zonder toegang tot het beheerplatform.

## 7. Game Tracker — eigen applicatie

### 7.1 Idee en doelstelling

Game Tracker is een zelfontwikkelde webapplicatie waarmee gebruikers hun gamecollectie en gespeelde gamesessies kunnen beheren.

Het idee achter de applicatie is om niet alleen bij te houden welke games iemand bezit of speelt, maar ook om een overzicht te krijgen van de gespeelde sessies.

Bij het ontwerpen van de applicatie werd rekening gehouden met gebruiksgemak en flexibiliteit. Daarom zijn er voor zowel het toevoegen van games als het registreren van speelsessies telkens twee mogelijkheden voorzien.

### 7.2 My Games — gamecollectie beheren

Binnen de sectie My Games kan een gebruiker games aan de persoonlijke collectie toevoegen.

Er zijn twee manieren om een game toe te voegen:

**1. Toevoegen via de RAWG-library**

De applicatie maakt gebruik van de externe RAWG-gamebibliotheek. Wanneer een game al in deze bibliotheek bestaat, kan de gebruiker het spel opzoeken en selecteren.

De beschikbare informatie van de geselecteerde game wordt gebruikt om deze aan de persoonlijke gamecollectie toe te voegen.

**2. Manueel een game toevoegen**

Niet iedere game is noodzakelijk terug te vinden via de externe bibliotheek. Daarom kan de gebruiker ook zelf een game toevoegen door de gegevens manueel in te vullen.

Deze mogelijkheid is bedoeld voor games die niet in RAWG terug te vinden zijn of die de gebruiker niet via de zoekfunctie kan vinden.

Ook deze games worden aan de persoonlijke collectie toegevoegd.

Door beide mogelijkheden aan te bieden, is de gebruiker niet volledig afhankelijk van de externe RAWG-bibliotheek.

### 7.3 Play Sessions — speelsessies registreren

Binnen Play Sessions kan de gebruiker bijhouden wanneer en hoelang die een bepaalde game heeft gespeeld.

Ook hiervoor zijn twee mogelijkheden voorzien:

**1. Automatische registratie met een timer**

Wanneer de gebruiker begint te spelen, kan die een timer starten voor de gekozen game.

Wanneer de speelsessie afgelopen is, kan de gebruiker de timer stoppen. De speelsessie wordt vervolgens geregistreerd.

Dit maakt het mogelijk om speelsessies bij te houden zonder de gegevens telkens volledig manueel te moeten invoeren.

**2. Manuele registratie van een speelsessie**

Het kan gebeuren dat een gebruiker vergeet de timer te starten tijdens het spelen.

Om te vermijden dat deze speelsessie verloren gaat, kan de gebruiker achteraf een speelsessie manueel toevoegen.

Op die manier blijft de speelgeschiedenis zo volledig mogelijk, ook wanneer de automatische timer niet gebruikt werd.

### 7.4 Ontwerpkeuzes

Bij de ontwikkeling van Game Tracker werd bewust gekozen voor dubbele invoermogelijkheden.

De RAWG-integratie maakt het eenvoudiger om bestaande games aan de collectie toe te voegen, terwijl manuele invoer flexibiliteit biedt voor ontbrekende games.

De timer vereenvoudigt de registratie van speelsessies. De manuele invoermogelijkheid zorgt ervoor dat gebruikers achteraf vergeten sessies kunnen aanvullen.

Het belangrijkste uitgangspunt is dat de gebruiker controle behoudt over de eigen gamecollectie en speelgeschiedenis.

### 7.5 Technische architectuur

Game Tracker bestaat uit twee afzonderlijke onderdelen: een frontend en een backend.

De frontend werd ontwikkeld met TypeScript, HTML en CSS. De backend gebruikt Node.js met Express en verwerkt de aanvragen van de frontend. Beide onderdelen draaien in afzonderlijke Docker-containers.

De frontend communiceert met de backend via HTTP-aanvragen naar de API-routes. Hiervoor wordt onder andere de JavaScript-functie `fetch()` gebruikt.

### 7.6 Backend en API

De backend werd ontwikkeld met Express en biedt verschillende API-endpoints aan.

De belangrijkste endpoints zijn:

| Methode | Endpoint | Functie |
|---|---|---|
| GET | `/api/games` | Alle games ophalen |
| POST | `/api/games` | Een game toevoegen |
| PUT | `/api/games/:id` | Een game aanpassen |
| DELETE | `/api/games/:id` | Een game verwijderen |
| GET | `/api/rawg/search` | Games zoeken via RAWG |
| POST | `/api/games/:id/sessions/start` | Een speelsessie starten |
| POST | `/api/games/:id/sessions/stop` | Een speelsessie stoppen |
| GET | `/api/sessions/active` | De actieve speelsessie ophalen |
| GET | `/api/games/:id/sessions` | Speelsessies van een game ophalen |
| POST | `/api/games/:id/sessions` | Een speelsessie manueel toevoegen |
| DELETE | `/api/games/:gameId/sessions/:sessionId` | Een speelsessie verwijderen |

De backend controleert onder andere of verplichte gegevens ingevuld zijn, of game-ID's geldig zijn en of de opgegeven status toegelaten is. Ook wordt gecontroleerd of een game niet al in de collectie aanwezig is.

### 7.7 RAWG-integratie

Voor het opzoeken van games wordt de externe RAWG API gebruikt.

De frontend stuurt een zoekterm naar de eigen backend. De backend voert vervolgens de aanvraag uit bij RAWG en geeft enkel de benodigde gegevens terug aan de frontend, zoals de naam, releasedatum, coverafbeelding, platformen en genres.

De API-key wordt via een omgevingsvariabele aan de backend doorgegeven. Hierdoor hoeft deze sleutel niet in de frontendcode opgenomen te worden.

Wanneer een game wordt toegevoegd, worden de relevante gegevens in PostgreSQL opgeslagen. Ook games die niet via RAWG gevonden worden, kunnen manueel worden toegevoegd.

### 7.8 Database en gegevensbeheer

Game Tracker gebruikt PostgreSQL als relationele database. De backend maakt verbinding met de database via de `pg`-bibliotheek en gebruikt een connection pool om databaseverbindingen te beheren.

De database bestaat uit drie belangrijke tabellen:

- **games:** bevat de gegevens van de gamecollectie.
- **play_sessions:** bevat de afgeronde speelsessies.
- **active_sessions:** bevat de speelsessie die momenteel loopt.

De tabellen zijn met elkaar verbonden via foreign keys. Wanneer een game verwijderd wordt, worden de bijbehorende speelsessies automatisch mee verwijderd dankzij `ON DELETE CASCADE`.

Er werd ook een unieke index voorzien op `active_sessions`. Hierdoor kan er maximaal één actieve speelsessie tegelijk bestaan.

### 7.9 Technische werking van de timer

Wanneer een gebruiker een speelsessie start, wordt een record in `active_sessions` aangemaakt. De starttijd wordt automatisch door PostgreSQL vastgelegd.

De frontend haalt deze actieve sessie op en berekent vervolgens hoe lang de sessie al loopt. De weergegeven timer wordt iedere seconde bijgewerkt.

Wanneer de gebruiker de sessie stopt, berekent de backend de verstreken speelduur en slaat deze op in `play_sessions`. Daarna wordt het record uit `active_sessions` verwijderd.

Deze bewerkingen worden uitgevoerd binnen een PostgreSQL-transactie. Daardoor worden de wijzigingen samen bevestigd of bij een fout teruggedraaid.

### 7.10 Validatie en foutafhandeling

Zowel de frontend als de backend bevatten controles om ongeldige invoer te voorkomen.

Voorbeelden hiervan zijn:
- Een gametitel moet ingevuld zijn en mag maximaal 100 tekens bevatten.
- De status van een game moet `planned`, `playing` of `completed` zijn.
- Een manueel geregistreerde speelsessie moet een positieve speelduur hebben.
- Een game en speelsessie moeten met geldige ID's worden aangesproken.
- Dubbele games en meerdere gelijktijdige actieve speelsessies worden geweigerd.

De frontend toont meldingen wanneer een actie slaagt of mislukt. Voor verwijderacties wordt eerst een bevestigingsvenster getoond.

Daarnaast worden bepaalde gegevens veilig weergegeven door HTML-tekens te escapen. Coverafbeeldingen worden enkel geladen wanneer ze afkomstig zijn van een toegelaten HTTPS-bron.


## 8. Nextcloud — bestandsopslag

Nextcloud werd als self-hosted cloudoplossing geïnstalleerd binnen de Docker-infrastructuur.

De toepassing biedt gebruikers de mogelijkheid om bestanden centraal op te slaan en via een webinterface te beheren.

Nextcloud gebruikt PostgreSQL als database en is bereikbaar via `cloud.olena-husieva.dev`. De toegang wordt beveiligd met de eigen gebruikersauthenticatie van Nextcloud.

Voor de demonstratie werd een afzonderlijk account voor de leerkracht aangemaakt. Dit account beschikt over standaardgebruikersrechten en heeft geen beheerdersrechten.

De bestaande Nextcloud-installatie en gegevens werden van de lokale ontwikkelomgeving naar de Azure VM overgebracht.

## 9. Uptime Kuma — monitoring

Uptime Kuma wordt gebruikt om de beschikbaarheid van verschillende diensten te controleren.

Er werden monitors ingesteld voor onder andere:
- De publieke setup-pagina.
- Authentik.
- Game Tracker Backend.
- Game Tracker Frontend.

Via het beheerdersdashboard kunnen de status en beschikbaarheid van de gecontroleerde diensten opgevolgd worden.

Daarnaast werd een publieke statuspagina aangemaakt onder:

`https://status.olena-husieva.dev/status/devops`

Deze pagina kan zonder account geraadpleegd worden en toont de status van de geselecteerde diensten. De leerkracht kan hierdoor de beschikbaarheid controleren zonder toegang te krijgen tot het beheerdersdashboard.

De statuspagina wordt automatisch vernieuwd. De ingestelde vernieuwingsinterval bedraagt vijf minuten.


## 10. Back-upstrategie en Backrest

### 10.1 Automatische back-ups

Om gegevensverlies te beperken, werd een automatisch back-upsysteem voorzien.

Een Bash-script bevindt zich in `backup/scripts/backup.sh`. Dit script maakt back-ups van verschillende onderdelen van de infrastructuur:

- PostgreSQL-databases.
- Authentik-media en templates.
- Uptime Kuma-gegevens.
- Nextcloud-bestanden.
- Traefik-certificaten.

De back-ups worden opgeslagen in de map `backup/` op de Azure VM.

Via een cronjob wordt het script dagelijks automatisch uitgevoerd om 21:00 UTC. Het script verwijdert daarnaast back-ups die ouder zijn dan veertien dagen.

Tijdens bepaalde back-upbewerkingen worden diensten tijdelijk gestopt om de gegevens consistent te kunnen archiveren. Daarna worden de diensten opnieuw gestart.

### 10.2 Beveiliging van back-ups

De toegang tot de back-upmap werd beperkt met Linux-bestandsrechten.

- De back-upmap heeft rechten `700`.
- De back-upbestanden hebben rechten `600`.

Hierdoor kunnen andere lokale gebruikers de back-upbestanden niet zomaar lezen of aanpassen.

De back-ups worden momenteel niet versleuteld. Encryptie is een mogelijke toekomstige verbetering, zeker wanneer back-ups buiten de server worden opgeslagen.

### 10.3 Backrest en Restic

Naast het eigen back-upscript werd Backrest geïnstalleerd als grafische beheerinterface voor Restic.

Backrest maakt het mogelijk om back-uprepositories en back-upplannen te beheren en de beschikbare snapshots op te volgen.

Het ingestelde back-upplan heet `DevOps_Backup_Files` en voert dagelijks om 02:00 uur een back-up uit.

Het retentiebeleid bewaart:
- 7 dagelijkse snapshots.
- 4 wekelijkse snapshots.
- 6 maandelijkse snapshots.

Daarnaast zijn periodieke onderhouds- en controlebewerkingen voor de repository ingesteld.

### 10.4 Toegangsbeheer van Backrest

Backrest is beveiligd met een afzonderlijk beheerdersaccount.

Tijdens de configuratie werd onderzocht of een afzonderlijk account met uitsluitend leesrechten voor de leerkracht kon worden aangemaakt. In de gebruikte configuratie werd hiervoor geen geschikte afzonderlijke read-only gebruikersrol gevonden.

Om ongewenste wijzigingen aan de back-upconfiguratie en repositories te voorkomen, blijft de beheerinterface daarom beperkt tot de beheerder.

De algemene back-upstrategie en het retentiebeleid kunnen wel via de statische overzichtspagina geraadpleegd worden.

### 10.5 Hersteltesten en beperkingen

Er werden gedeeltelijke hersteltesten uitgevoerd.

Een PostgreSQL-back-up werd hersteld in een tijdelijke PostgreSQL-container en gecontroleerd. Ook werd een Uptime Kuma-back-up uitgepakt en werd de integriteit van de SQLite-database gecontroleerd.

Een volledige hersteltest van de volledige productie-infrastructuur werd nog niet uitgevoerd.

## 11. CI/CD en automatische deployment

### 11.1 GitHub Actions

Voor de automatisering van het ontwikkelproces werd GitHub Actions gebruikt.

De CI-workflow voert buildcontroles uit voor zowel de backend als de frontend van Game Tracker.

De workflow wordt uitgevoerd bij:
- Pushes naar de branches `main` en `feature/devops-onderdelen`.
- Pull requests gericht op `main`.

Beide onderdelen worden afzonderlijk gebouwd met Node.js 24. Wanneer een build mislukt, wordt de workflow niet succesvol afgerond.

### 11.2 Self-hosted runner

Voor de deployment werd een self-hosted GitHub Actions runner geïnstalleerd op de Azure VM.

Hierdoor kunnen deploymenttaken rechtstreeks op de server uitgevoerd worden.

Wanneer wijzigingen naar `main` worden gepusht en de buildcontroles slagen, voert de runner de deployment uit.

De Docker Compose-configuratie bouwt vervolgens de nieuwe Game Tracker backend- en frontend-images en start deze containers opnieuw op.

De deploymentworkflow is momenteel gericht op Game Tracker en voert dus geen volledige herdeployment van alle infrastructuurdiensten uit.


## 12. Healthchecks en statuscontrole

Naast de monitoring via Uptime Kuma werden Docker healthchecks ingesteld.

Deze controles laten Docker nagaan of bepaalde containers correct functioneren. Afhankelijk van de dienst wordt bijvoorbeeld gecontroleerd of een HTTP-endpoint bereikbaar is of dat PostgreSQL verbindingen aanvaardt.

Healthchecks werden voorzien voor onder andere:
- PostgreSQL.
- Game Tracker Backend.
- Game Tracker Frontend.
- Traefik.
- De statische website.
- Nextcloud.
- Backrest.

Authentik en Uptime Kuma beschikken daarnaast over eigen healthchecks vanuit hun containerconfiguratie.

Tijdens de eindcontrole rapporteerde Docker alle tien containers als `healthy`.

## 13. Testresultaten

De belangrijkste onderdelen van de infrastructuur werden afzonderlijk getest.

| Onderdeel | Testresultaat |
|---|---|
| Docker-containers | Alle tien containers healthy |
| Publieke HTTPS-diensten | TLS-controle succesvol voor zes subdomeinen |
| Authentik | Aanmelden en toegang tot beveiligde toepassingen getest |
| Game Tracker | Games toevoegen, aanpassen en verwijderen getest |
| Play Sessions | Timer en manuele registratie getest |
| Nextcloud | Aanmelden met afzonderlijk gebruikersaccount getest |
| Uptime Kuma | Monitoring en publieke statuspagina getest |
| Back-upscript | Uitvoering en logbestanden gecontroleerd |
| PostgreSQL-herstel | Gedeeltelijke hersteltest uitgevoerd |
| Uptime Kuma-herstel | Database-integriteit van back-up gecontroleerd |
| CI/CD | Build en automatische deployment getest |

De publieke HTTPS-verbindingen werden gecontroleerd met `curl`. Voor alle zes subdomeinen slaagde de TLS-certificaatcontrole.

Ook werd de toegang tot de toepassingen getest via een privébrowservenster. Hierdoor kon gecontroleerd worden of de authenticatie en publieke statuspagina correct functioneerden zonder gebruik te maken van bestaande browsersessies.

## 14. Beperkingen en mogelijke verbeteringen

Hoewel de belangrijkste projectdoelstellingen gerealiseerd werden, zijn er nog enkele mogelijke verbeteringen:

- **Back-upencryptie:** de huidige back-upbestanden worden niet versleuteld. Encryptie zou de vertrouwelijkheid van de back-ups verder verbeteren.
- **Volledige hersteltest:** er werden gedeeltelijke hersteltesten uitgevoerd, maar een volledige herstelprocedure van de volledige infrastructuur moet nog getest worden.
- **Gebruikersspecifieke Game Tracker-data:** de huidige database koppelt games niet aan afzonderlijke gebruikers. De gamecollectie wordt daardoor gedeeld.
- **Backrest-toegang:** er werd geen geschikte read-only gebruikersrol gevonden voor de leerkracht. De beheerinterface blijft daarom beperkt tot de beheerder.
- **CI/CD-uitbreiding:** de automatische deployment is momenteel gericht op Game Tracker. In de toekomst kan dit uitgebreid worden naar andere diensten.

## 15. Conclusie

Voor dit project werd een self-hosted infrastructuur opgebouwd op een virtuele machine in Microsoft Azure.

Met Docker en Docker Compose werden tien containers beheerd. Traefik verzorgt de reverse proxy en de publieke HTTPS-toegang tot zes subdomeinen. Authentik biedt centrale authenticatie voor de daarvoor geconfigureerde toepassingen.

Naast de zelfontwikkelde Game Tracker-applicatie werden ook Nextcloud, Uptime Kuma en Backrest geïntegreerd. Er werd aandacht besteed aan netwerkbeveiliging, gebruikersbeheer, monitoring, back-ups en automatische deployment via GitHub Actions.

De infrastructuur werd getest en de belangrijkste diensten functioneren zoals verwacht. De projectdoelstellingen rond containerisatie, publieke HTTPS-toegang, reverse proxy, authenticatie, databasegebruik, monitoring en back-ups werden gerealiseerd.

Het project bood de mogelijkheid om verschillende DevOps-technologieën te combineren in één werkende, zelfbeheerde infrastructuur.

