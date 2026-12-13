# PixelAnim

PixelAnim is a browser-based pixel-animation editor and ESPHome streaming backend for LED matrices. It includes a frame editor, palette-based 4-bit color, a node-graph editor and live streaming.

## Screenshots

![Frame editor with color palette, preview and frame strip](docs/screenshots/editor.png)

![Node editor: a scrolling line generated as 8 frames](docs/screenshots/nodes.png)

<p>
  <img src="docs/screenshots/send.png" alt="Send to ESPHome window with board selection" width="380">
  <img src="docs/screenshots/boards.png" alt="Saved boards manager" width="380">
</p>

![Login screen](docs/screenshots/login.png)

## Matrix formats

The backend and editor support these logical matrix sizes:

| Matrix | Monochrome payload | 4-bit color payload |
|---|---:|---:|
| 8×8 | 8 bytes / 16 hex chars | 32 bytes / 64 hex chars |
| 32×8 | 32 bytes / 64 hex chars | 128 bytes / 256 hex chars |
| 16×16 | 32 bytes / 64 hex chars | 128 bytes / 256 hex chars |

Pixels are serialized row-major, from the top-left, row by row. Monochrome uses one bit per pixel (most-significant bit first within each byte); color uses one hexadecimal nibble per pixel and a separate 16-entry RGB palette. The 32×8 and 16×16 formats have the same payload length but different geometry.

**Firmware note:** the 16×16 backend/editor path is prepared, but a matching 16×16 ESPHome firmware configuration is not included yet. The target firmware must expose the configured services and interpret the payload in the same row-major order. The existing 8×8 firmware remains the reference for service names and payload conventions; do not assume its pins, LED mapping, or hardware setup apply to a 16×16 board.

## Run with Docker Compose

1. Copy the example environment file and adjust it (see [Configuration](#configuration)):

   ```sh
   cp .env.example .env
   ```

2. Start the application:

   ```sh
   docker compose up -d --build
   ```

3. Open [http://localhost:9900](http://localhost:9900).

The SQLite database is stored in the named `pixelanim_data` volume. `compose.yml` is intentionally generic; adapt ports, volumes, user IDs, reverse-proxy labels, and networks to your own deployment (for example in a `compose.override.yml`).

## Configuration

All settings are environment variables, read from `.env` by `compose.yml`:

| Variable | Default | Description |
|---|---|---|
| `PIXELANIM_PORT` | `9900` | Host port of the web interface |
| `TZ` | `Europe/Rome` | Container time zone |
| `ESP_API_KEY` | *(empty)* | Fallback ESPHome API key (noise_psk), used when the key field in the UI is empty |
| `STREAM_SERVICE` | `mostra_frame` | ESPHome service for monochrome live frames |
| `COLOR_SERVICE` | `mostra_frame_colore` | ESPHome service for color live frames |
| `STOP_SERVICE` | `ferma_stream` | ESPHome service that stops live streaming |
| `COLOR_LOAD_SERVICE` | `carica_animazione_colore` | ESPHome service that uploads a color animation |
| `MONO_MAX_BYTES` | `2048` | Monochrome animation buffer on the firmware (bytes) |
| `COLOR_MAX_BYTES` | `8192` | Color animation buffer on the firmware (bytes) |
| `ACK_TIMEOUT` | `2.0` | Seconds to wait for the board to confirm a streamed frame |
| `UPLOAD_ACK_TIMEOUT` | `10.0` | Seconds to wait for the board to confirm an upload |

`DB_PATH` (SQLite file, `/data/pixelanim.db` in the container) is set by `compose.yml`.

Delivery confirmation requires ESPHome 2025.12 or later with `supports_response` on the action; older firmware keeps working without confirmation.

## Boards

Boards can be saved from **⚙ BOARD** in the *Send to ESPHome* window: name, IP address or host name (e.g. `ledboard.local`), API port, `noise_psk` key, size (8×8, 32×8, 16×16), color or monochrome, and 180° rotation. The selected board is used for uploads and for live streaming; it can be picked in the send window or in the streaming bar, and choosing it also sets its rotation and color mode. A warning is shown when the animation size does not match the board.

The key is stored in the database and never sent back to the browser: when editing, leave it empty to keep it. A board without a key uses `ESP_API_KEY`. Host names are resolved by the server, and only local-network addresses are accepted. The **Manual (IP)** entry keeps the previous behavior: address, port and key typed in the window, without saving them.

## Users

On first start the app asks you to create the administrator account; after that, every visit requires a user name and password (passwords are stored as PBKDF2 hashes). There are two roles:

- **base**: creates animations and sees and edits only their own;
- **admin**: sees and edits every animation (the owner's name is shown in the list) and manages users from the button with their name in the header: create, change role or password, delete.

A base user can change their own password from the same button. At least one administrator must always remain. Animations created before users were introduced are assigned to the first administrator when that account is created; those of a deleted user have no owner and are visible to administrators only.

For now permissions apply **to the interface only**: the API does not require credentials (see [Security and public deployment](#security-and-public-deployment)).

## ESPHome services

Default service names (configurable with environment variables):

- `mostra_frame`: monochrome live frame
- `mostra_frame_colore`: indexed-color live frame and palette
- `ferma_stream`: stop live streaming / restore previous firmware state
- `carica_animazione_colore`: optional upload of a stored color animation
- `carica_animazione`: optional monochrome animation upload

The backend keeps both saved animations and streaming endpoints. Streaming does not require uploading an animation to the board. The reference buffer limits are 2048 bytes for monochrome saved animations and 8192 bytes for color saved animations; actual limits must match the firmware.

## Security and public deployment

User login only limits what the interface shows: the API **does not require authentication**, and anyone who can reach the service can read and change all data. ESPHome API keys are powerful device credentials. Keep the service on a trusted LAN or protect it with an authenticated reverse proxy/VPN before allowing remote access. Do not expose port 9900 directly to the public Internet.

Saved boards keep their ESPHome keys in the SQLite database: protect the `/data` volume and its backups.

Never commit `.env`, database files, logs, backups, or personal deployment configuration. The public repository should contain `.env.example` and a generic `compose.yml`, not local secrets or private infrastructure details. Check the full Git history before making an existing repository public: removing a secret from the latest files does not remove it from earlier commits.

## Versions

Releases follow semantic versioning (`MAJOR.MINOR.PATCH`, still 0.x while the data format may change) and are tagged `vX.Y.Z`. The installed version is shown next to the title and returned by `GET /api/version`. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Development

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
DB_PATH=./data/pixelanim.db uvicorn main:app --host 127.0.0.1 --port 9900
```

Create the `data` directory before starting if it does not exist.

## License

No license has been selected yet. Until a license is added, do not assume that public availability grants permission to reuse or redistribute the code.
