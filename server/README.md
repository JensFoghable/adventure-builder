# Submission server

Receives `.adventure.json` files from the editor and serves the admin API. Node 20 or newer, no dependencies.

```
ADMIN_TOKEN=pick-a-long-secret npm run server
```

On a plain Node container, copy `server/` and `package.json` (the `tools/` folder is only needed if you turn the converter on), then run `node server/index.mjs`.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `SERVER_PORT` (or `PORT`) | `8787` | Port to listen on. Pterodactyl sets `SERVER_PORT`. |
| `HOST` | `127.0.0.1` | Bind address. Use `0.0.0.0` inside a container. |
| `DATA_DIR` | `server/data` | Submissions are stored as `<DATA_DIR>/submissions/<id>/adventure.json` and `meta.json`. |
| `ADMIN_TOKEN` | none | Bearer token for `/api/admin/*`. With no token the admin API answers 404. |
| `ALLOWED_ORIGINS` | the Pages origin, `http://localhost:*`, `http://127.0.0.1:*` | Comma separated list. A trailing `:*` allows any port. |
| `MAX_SUBMISSIONS` | 2000 | New submissions are refused with 503 once this many are stored. |
| `TRUST_PROXY` | off | Set to `1` behind a reverse proxy. The client address is then the last `X-Forwarded-For` entry. Leave it off when the port is reachable directly, or clients can spoof their address. |
| `CONVERTER_SCRIPT` | none | Path to `tools/adventure_to_world.py`. Without it, approving only records the decision. |
| `PYTHON` | `python` / `python3` | Interpreter used for the converter. |
| `STAGING_DIR` | `<DATA_DIR>/staging` | Where converter output goes when the converter is on. |

## API

Public:

- `POST /api/submissions` takes the adventure file (2 MB at most, licence `CC-BY-SA-4.0`, 5 per hour per address). Answers `201 {id}`.
- `GET /api/submissions/<id>/status` gives `{status, note}`; the note is only shown for rejected ones.

Admin (`Authorization: Bearer <token>`):

- `GET /api/admin/submissions?status=&rarity=` and `GET /api/admin/submissions/<id>`
- `POST /api/admin/submissions/<id>/approve` with `{rarity, version?}`
- `POST /api/admin/submissions/<id>/reject` with `{note}`
- `POST /api/admin/submissions/<id>/pulled` marks an approved submission as fetched

## Getting approved adventures home

The production host has no converter. On the machine that has the repo checkout:

```
set EARTHFORGE_API=https://your-host
set EARTHFORGE_ADMIN_TOKEN=...
python -I tools/pull_approved.py
```

Each approved, not yet pulled adventure is downloaded with its approved rarity, converted into `tools/out/approved/<id>/` and marked as pulled on the server. Nothing is deployed.

## Tests

```
npm run test:server
```
