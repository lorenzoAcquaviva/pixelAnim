# Changelog

All notable user-facing changes to PixelAnim are documented here.
Versions follow [semantic versioning](https://semver.org/) (still 0.x: the data format may change).

## [0.4.1] - 2026-12-13

- Screenshots in the README.

## [0.4.0] - 2026-12-13

- Users and roles: login with user name and password (the first account created is the administrator). *Base* users create animations and see only their own; *admin* users see every animation with its owner and manage users (create, change role or password, delete). Existing animations are assigned to the first administrator. Permissions are enforced in the interface only: the API still requires no credentials.

## [0.3.0] - 2026-12-08

- New app icon (favicon and home-screen icon): an 8×8 LED matrix with a pixel "P".
- Saved boards: name, IP address or host name, port, `noise_psk` key, size, color and rotation, managed from **⚙ BOARD** and selectable in the send window and in the streaming bar. Keys stay on the server; the manual IP entry is still available.

## [0.2.0] - 2026-12-08

- Added the IF graph node: compares two values (`==`, `!=`, `contains`, `starts_with`, `ends_with`, `is_empty`, `>`, `<`, `>=`, `<=`, optionally case-sensitive).
- Added delivery confirmation for boards running ESPHome 2025.12 or later (`supports_response` on the action): uploads report whether the board confirmed the data, and the new "⏱ misura" streaming mode shows round-trip time, skipped frames, timeouts and rejected frames. New settings `ACK_TIMEOUT` and `UPLOAD_ACK_TIMEOUT`.
- Uploads can optionally ask the firmware to also save the animation to flash (`salva` argument; firmware without it ignores it).
- The installed version is shown next to the title and returned by `GET /api/version`.
- The ESPHome key field is now empty by default: when left empty, the server uses `ESP_API_KEY`.
- The example deployment is now `compose.yml`, configured entirely through `.env`.

## [0.1.0] - 2026-11-26

- Expanded the Bitmap graph node to editable 1–16 × 1–16 grids with optional per-pixel palette colors; new bitmaps start empty and existing 8×8 bitmaps are migrated.
- Added 16×16 matrix support to animation creation, frame validation, editor, previews, monochrome/color payload conversion, streaming validation.
- Kept existing saved-animation and live-streaming workflows.
- Added public deployment examples and excluded local secrets/runtime data from the release package.
- Added an example ESPHome board configuration (`esphome-api.example.yaml`).
