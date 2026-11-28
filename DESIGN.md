# Design

Direction: **Adventure module**. The editor is set like a modern indie adventure module. Triggers are keyed locations, numbered 1, 2, 3 in ink circles. The same number appears in the Triggers panel and above the trigger's cells on the 3D plate. Mobs form an encounter table, and the chest is the treasure. Written 28 Nov 2026 from the built CSS (`src/style.css`) and markup (`src/main.ts`, `src/icons.ts`).

## Tokens

| Token | Value | Use |
|---|---|---|
| `--ground` | #121418 | app ground, inputs, canvas surround |
| `--page` / `--page-2` / `--page-3` | #181b20 / #1f232a / #272c35 | panels, panel body, raised controls |
| `--rule` / `--rule-strong` | #2f343e / #434a57 | hairlines, control borders |
| `--paper` | #ece8e0 | text |
| `--muted` / `--faint` | #a3a8b2 / #737a86 | secondary text, hints and shortcut keys |
| `--ink` | #ff7a45 | the one spot colour: primary action, active tool, trigger keys, focus rings, selection |
| `--on-ink` | #1a0e08 | text on ink |
| `--warn` / `--bad` | #f0b44c / #ff8a80 | notes, errors, hostile |
| rarity colours | `RARITY_COLOR` in `src/blocks.ts` | rarity chip and chest only |

The 3D stage background is #1c2027 while editing and sky #9fc6e8 in the playtest (`Stage.mood`).

## Type

- **Big Shoulders Display 800**, uppercase: panel headings, brand and the start title, plus key numerals and step numbers. Never used for buttons or labels.
- **Public Sans 400–700:** all UI text.
- **JetBrains Mono:** coordinates, counts and keyboard shortcuts only.

## Components

- **Buttons:** 32 px high with a 6 px radius. Default is raised (`--page-3`). `.primary` fills with ink. `.quiet` is a borderless top-bar action. `.seg` joins buttons edge to edge, and `.x` is the close icon.
- **Tools:** a 3×2 grid of icon tiles with the shortcut in the corner. The active tool fills with ink.
- **Tabs:** text tabs. The active tab gets a 2 px ink underline.
- **Trigger card (`.rule`):** ink key circle, title, and WHEN/THEN rows with small-caps ink labels.
- **Encounter table (`.enc`):** hairline rows, hostile shown in `--bad`.
- **Radio/check rows:** bordered rows that get an ink border and wash when checked.
- **Icons:** authored 20 px stroke icons in `src/icons.ts`, 1.6 stroke, round caps. No glyphs or emoji.
- **Texture:** a faint 5 px halftone dot field (`--dots`) on the top bar and the start backdrop only.

## Rules

- Ink marks action, selection and keys, nothing else.
- Motion is 160–220 ms ease-out on state changes only. `prefers-reduced-motion` turns it off.
- Rarity colours stay semantic and are never decoration.
