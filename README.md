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
- Block textures come from Pixel Perfection by XSSheep and Nova Wostra, by way of Mineclonia, under CC BY-SA 4.0. `src/pack/CREDITS.md` says who made what and what was changed. The few blocks the pack does not cover well (redstone wire, repeater, lever, tripwire hook and flower pot) are drawn by the page. Nothing in it comes from Mojang.
- `python -I tools/build_texture_pack.py <mineclonia>/src` rebuilds `src/pack/` after `node tools/texture-keys.mjs > tools/texture-keys.json` has listed the textures the builder asks for.
- The Adventure tab can swap in other block textures: Minecraft 1.21.11's own, which the browser downloads from Mojang's servers and checks against Mojang's SHA-1 after the player confirms they own the game and accept the EULA, or a Java resource pack or Minecraft `.jar` the player picks from their own computer. `src/userpack.ts` reads the file in the browser, keeps only the block textures, and stores the result in IndexedDB. Nothing is uploaded, and the repository and the build hold no Mojang files. Anything a pack lacks falls back to Pixel Perfection.
- The plate is lit by a sun with soft shadows, a hemisphere fill light and per-corner shading, under a painted sky (`src/sky.ts`). Packs above 16 pixels are mipmapped so they do not shimmer at a distance. Torches, lava, glowstone and lit lamps are drawn unlit so they glow.

## Sending and review

- Set `VITE_SUBMIT_URL` (for example `https://host/api/submissions`) when building the editor to show a Send to Earthforge button on the Send tab. Without it the button is hidden and only Save is offered.
- `admin.html` is the review page: sign in with the admin token (kept in sessionStorage only), filter by rarity and status, view and test each submission, then approve it in any rarity or reject it with a note. Set `VITE_ADMIN_API` to preset the server address.
- The submission server and its settings are described in `server/README.md`. Run it with `ADMIN_TOKEN=... npm run server`, and the tests with `npm run test:server`.
- `tools/pull_approved.py` downloads approved submissions to the machine with the converter and converts them.

## Coordinates

x and z are centred on the plate. y = 0 is the ground layer; building starts at y = 1, and bedrock is at y = -depth. The exporter adds the plate's real height offset.

## File format

`format: "earthforge-adventure"`, `version: 1`: `meta` (name, author, rarity, description), `plate`, `blocks` (palette plus `[x, y, z, paletteIndex]` cells), `chest` (`pos`, `cover`), `mobs`, `start` and `rules`.
