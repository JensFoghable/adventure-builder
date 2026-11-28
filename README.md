# Adventure Builder

A browser editor for Earthforge crystal adventures. Build a plate, hide the adventure chest, place mobs, add triggers, play it in the browser and save it as an `.adventure.json` file.

```
npm install
npm run dev      # http://localhost:5173 (any free port)
npm run build    # static site in dist/
```

## What it does

- Plate sizes match the original adventures: 12×12 with a 6×6 hole (70 originals), 12×12 with a 10×10 hole, 16×16 with a 10×10 hole, and a fully open 16×16.
- The block list comes from `community-worlds/allowed_blocks.json`, the blocks the converter and the client are known to handle. Beds, tall flowers and TNT are left out for now.
- Mobs come from the ingest allow-list in `community-worlds/ingest_verify.py`.
- Triggers use the adventure-chests mod's definition format: `when` with `blocks` (`is`/`not`, `min`, `latch`) and `mobsCleared` (`true` or `within`), and `then` with `chest`, `setBlocks` and `summon`.
- In test mode you can walk, mine, place, fight, use levers, buttons, plates and doors, and see the redstone light lamps. Water does not flow, and the redstone is simplified.
- All textures are drawn by the page. Nothing in it comes from Mojang.

## Coordinates

x and z are centred on the plate. y = 0 is the ground layer; building starts at y = 1, and bedrock is at y = -depth. The exporter adds the plate's real height offset.

## File format

`format: "earthforge-adventure"`, `version: 1`: `meta` (name, author, rarity, description), `plate`, `blocks` (palette plus `[x, y, z, paletteIndex]` cells), `chest` (`pos`, `cover`), `mobs`, `start` and `rules`.
