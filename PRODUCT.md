# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A mix of young Minecraft players (around 12 and up) and adult fans who played Minecraft Earth in 2019–21. They use a desktop browser with mouse and keyboard, often in long building sessions, to make crystal adventures for the Earthforge revival server. Confirmed by the user, 28 Nov 2026.

## Product Purpose
A browser editor where anyone can build an Earth-style crystal adventure (a plate with a hole, caves under the deck, a hidden adventure chest, mobs and triggers), play it in the browser, and send it to the Earthforge team, who review it and put it into the adventure pool. Success: people who never touched the server's pipeline make adventures that end up being played on phones.

## Positioning
The only builder made for Minecraft Earth adventures specifically. Plate sizes and frames are measured from the 155 original adventures, triggers write the server's own chest-rule format, and the browser test plays the same rules the server runs.

## Operating Context
Desktop browser, 3D viewport in the centre, block palette on one side, adventure panels on the other. Sessions alternate between building (orbit or fly camera, place and remove blocks), configuring (chest, mobs, triggers), and test-playing in first person. Files are saved locally and sent to the team; review and an admin page come later.

## Capabilities and Constraints
- Static site (Vite + TypeScript + three.js), hosted on GitHub Pages.
- Blocks come from the converter's allow-list; mobs from the ingest allow-list; triggers from the adventure-chests mod format.
- The page ships no Mojang files. Blocks are drawn by the page itself.
- English UI for an international community.

## Brand Commitments
Earthforge is the project's name. The user said the current Earthforge design is not good and should not constrain this. Wanted: "a cool modern editor", not AI-looking. Must not imitate Mojang or Minecraft branding.

## Evidence on Hand
No logos or brand assets worth keeping. No user testimonials. The example adventure "The Lever Cellar" is real content and is live on the dev server (28 Nov 2026).

## Product Principles
- Simple enough for a first adventure without reading anything.
- What works in the browser test must work on the server.
- Faithful to the original adventures' shapes and rules.
- The 3D work is the hero; the chrome stays out of the way.
