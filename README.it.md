# PixelAnim

PixelAnim è un editor di animazioni pixel via browser e backend di streaming verso matrici LED ESPHome. Include editor a frame, palette a 16 colori (4 bit per pixel), editor a nodi e streaming live.

## Screenshot

![Editor a frame con palette colori, anteprima e striscia dei frame](docs/screenshots/editor.png)

![Editor a nodi: una linea che scorre, generata in 8 frame](docs/screenshots/nodes.png)

<p>
  <img src="docs/screenshots/send.png" alt="Finestra di invio a ESPHome con la scelta della board" width="380">
  <img src="docs/screenshots/boards.png" alt="Gestione delle board salvate" width="380">
</p>

![Schermata di accesso](docs/screenshots/login.png)

## Formati matrice

Backend ed editor supportano queste dimensioni logiche:

| Matrice | Payload monocromatico | Payload colore 4 bit |
|---|---:|---:|
| 8×8 | 8 byte / 16 caratteri hex | 32 byte / 64 caratteri hex |
| 32×8 | 32 byte / 64 caratteri hex | 128 byte / 256 caratteri hex |
| 16×16 | 32 byte / 64 caratteri hex | 128 byte / 256 caratteri hex |

I pixel sono serializzati per righe, dall'angolo in alto a sinistra. Il monocromatico usa un bit per pixel (bit più significativo per primo in ogni byte); il colore usa un nibble esadecimale per pixel e una palette RGB separata da 16 voci. 32×8 e 16×16 hanno la stessa lunghezza del payload, ma geometria diversa.

**Nota firmware:** il percorso backend/editor 16×16 è predisposto, ma non è ancora inclusa una configurazione firmware ESPHome 16×16. Il firmware dovrà esporre i servizi configurati e interpretare il payload nello stesso ordine row-major. Il firmware 8×8 esistente è il riferimento per nomi dei servizi e convenzioni dei payload; non bisogna presumere che pin, mappatura LED o configurazione hardware siano riutilizzabili su una board 16×16.

## Avvio con Docker Compose

1. Copiare il file di esempio per le variabili d'ambiente e adattarlo (vedi [Configurazione](#configurazione)):

   ```sh
   cp .env.example .env
   ```

2. Avviare l'applicazione:

   ```sh
   docker compose up -d --build
   ```

3. Aprire [http://localhost:9900](http://localhost:9900).

Il database SQLite viene conservato nel volume Docker `pixelanim_data`. `compose.yml` è volutamente generico: adattare porte, volumi, UID/GID, etichette reverse proxy e reti al proprio ambiente (per esempio in un `compose.override.yml`).

## Configurazione

Tutte le impostazioni sono variabili d'ambiente, lette da `.env` tramite `compose.yml`:

| Variabile | Predefinito | Descrizione |
|---|---|---|
| `PIXELANIM_PORT` | `9900` | Porta dell'interfaccia web sull'host |
| `TZ` | `Europe/Rome` | Fuso orario del container |
| `ESP_API_KEY` | *(vuoto)* | Chiave API ESPHome (noise_psk) di riserva, usata quando il campo chiave nell'interfaccia è vuoto |
| `STREAM_SERVICE` | `mostra_frame` | Servizio ESPHome per i frame live monocromatici |
| `COLOR_SERVICE` | `mostra_frame_colore` | Servizio ESPHome per i frame live a colori |
| `STOP_SERVICE` | `ferma_stream` | Servizio ESPHome che ferma lo streaming |
| `COLOR_LOAD_SERVICE` | `carica_animazione_colore` | Servizio ESPHome che carica un'animazione a colori |
| `MONO_MAX_BYTES` | `2048` | Buffer del firmware per le animazioni monocromatiche (byte) |
| `COLOR_MAX_BYTES` | `8192` | Buffer del firmware per le animazioni a colori (byte) |
| `ACK_TIMEOUT` | `2.0` | Secondi di attesa della conferma di un frame in streaming |
| `UPLOAD_ACK_TIMEOUT` | `10.0` | Secondi di attesa della conferma di un caricamento |

`DB_PATH` (file SQLite, `/data/pixelanim.db` nel container) è impostato da `compose.yml`.

La conferma di ricezione richiede ESPHome 2025.12 o successivo con `supports_response` sull'azione; i firmware più vecchi continuano a funzionare senza conferma.

## Board

Le board si salvano da **⚙ BOARD** nella finestra *Invia a ESPHome*: nome, indirizzo IP o nome host (es. `ledboard.local`), porta API, chiave `noise_psk`, dimensioni (8×8, 32×8, 16×16), colore o monocromatica e rotazione di 180°. La board scelta si usa sia per i caricamenti sia per lo streaming live; si sceglie nella finestra di invio o nella barra dello streaming, e la scelta imposta anche la sua rotazione e la modalità colore. Se le dimensioni dell'animazione non corrispondono a quelle della board compare un avviso.

La chiave resta nel database e non viene mai rimandata al browser: in modifica, lasciare il campo vuoto per mantenerla. Una board senza chiave usa `ESP_API_KEY`. I nomi host vengono risolti dal server e sono accettati solo indirizzi della rete locale. La voce **Manuale (IP)** mantiene il funzionamento precedente: indirizzo, porta e chiave scritti nella finestra, senza salvarli.

## Utenti

Al primo avvio l'app chiede di creare l'account amministratore; dopo, ogni accesso richiede nome utente e password (le password sono salvate come hash PBKDF2). I ruoli sono due:

- **base**: crea animazioni e vede e modifica solo le proprie;
- **admin**: vede e modifica tutte le animazioni (con il nome del proprietario nell'elenco) e gestisce gli utenti dal pulsante con il proprio nome nell'intestazione: crea, cambia ruolo o password, elimina.

Un utente base può cambiare la propria password dallo stesso pulsante. Deve restare sempre almeno un amministratore. Le animazioni create prima dell'introduzione degli utenti passano al primo amministratore quando viene creato; quelle di un utente eliminato restano senza proprietario e le vedono solo gli amministratori.

Per ora i permessi valgono **solo nell'interfaccia**: le API non chiedono credenziali (vedi [Sicurezza e pubblicazione](#sicurezza-e-pubblicazione)).

## Servizi ESPHome

Nomi predefiniti (configurabili tramite variabili d'ambiente):

- `mostra_frame`: frame monocromatico live
- `mostra_frame_colore`: frame live con indici colore e palette
- `ferma_stream`: arresta lo streaming live e ripristina lo stato precedente del firmware
- `carica_animazione_colore`: caricamento opzionale di un'animazione colore salvata
- `carica_animazione`: caricamento opzionale di un'animazione monocromatica

Il backend mantiene sia le animazioni salvate sia gli endpoint di streaming. Lo streaming non richiede di caricare un'animazione sulla scheda. I limiti di riferimento dei buffer sono 2048 byte per le animazioni monocromatiche salvate e 8192 byte per quelle a colori; i limiti effettivi devono corrispondere al firmware.

## Sicurezza e pubblicazione

L'accesso con utente e password limita solo ciò che mostra l'interfaccia: le API **non richiedono autenticazione** e chiunque raggiunga il servizio può leggere e modificare tutti i dati. Le chiavi API ESPHome sono credenziali sensibili che consentono di controllare i dispositivi. Mantenere il servizio su una LAN fidata oppure proteggerlo con reverse proxy autenticato/VPN prima di consentire accessi remoti. Non esporre direttamente la porta 9900 su Internet.

Le board salvate conservano le chiavi ESPHome nel database SQLite: proteggere il volume `/data` e i suoi backup.

Non pubblicare mai `.env`, database, log, backup o configurazioni personali di deployment. Nel repository pubblico devono esserci `.env.example` e un `compose.yml` generico, non segreti o dettagli dell'infrastruttura privata. Prima di rendere pubblico un repository Git già esistente, controllare tutta la cronologia: rimuovere un segreto dai file correnti non lo elimina dai commit precedenti.

## Versioni

Le versioni seguono il versionamento semantico (`MAGGIORE.MINORE.CORREZIONE`, ancora 0.x finché il formato dei dati può cambiare) con tag `vX.Y.Z`. La versione installata è mostrata accanto al titolo e restituita da `GET /api/version`. Le modifiche sono elencate in [CHANGELOG.md](CHANGELOG.md).

## Sviluppo

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
DB_PATH=./data/pixelanim.db uvicorn main:app --host 127.0.0.1 --port 9900
```

Se non esiste, creare la directory `data` prima dell'avvio.

## Licenza

Non è ancora stata scelta una licenza. Fino all'aggiunta di una licenza, la pubblicazione del codice non implica automaticamente il permesso di riutilizzarlo o ridistribuirlo.
