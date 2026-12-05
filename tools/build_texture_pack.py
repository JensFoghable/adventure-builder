"""Build the builder's block texture sheet from the Mineclonia (Pixel Perfection) textures.

Usage: python -I tools/build_texture_pack.py <mineclonia-src-dir>

Reads tools/texture-keys.json (written by tools/texture-keys.mjs), finds a texture for every
key it knows, and writes src/pack/blocks.png, src/pack/blocks.json and src/pack/CREDITS.md.
Keys it does not know are left to the builder's own painter.
"""

import json
import os
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TILE = 16
COLS = 16

GRASS = (0x91, 0xBD, 0x59)
FOLIAGE = (0x77, 0xAB, 0x2F)
BIRCH = (0x80, 0xA7, 0x55)
SPRUCE = (0x61, 0x99, 0x61)

WOODS = {
    "oak": dict(planks="default_wood", log="default_tree", top="default_tree_top", leaves="default_leaves", tint=FOLIAGE,
                door="mcl_doors_door_wood", trapdoor="doors_trapdoor", sapling="default_sapling"),
    "spruce": dict(planks="mcl_core_planks_spruce", log="mcl_core_log_spruce", top="mcl_core_log_spruce_top", leaves="mcl_core_leaves_spruce", tint=SPRUCE,
                   door="mcl_doors_door_spruce", trapdoor="mcl_doors_trapdoor_spruce", sapling="mcl_core_sapling_spruce"),
    "birch": dict(planks="mcl_core_planks_birch", log="mcl_core_log_birch", top="mcl_core_log_birch_top", leaves="mcl_core_leaves_birch", tint=BIRCH,
                  door="mcl_doors_door_birch", trapdoor="mcl_doors_trapdoor_birch", sapling="mcl_core_sapling_birch"),
    "jungle": dict(planks="default_junglewood", log="default_jungletree", top="default_jungletree_top", leaves="default_jungleleaves", tint=FOLIAGE,
                   door="mcl_doors_door_jungle", trapdoor="mcl_doors_trapdoor_jungle", sapling="default_junglesapling"),
    "dark_oak": dict(planks="mcl_core_planks_big_oak", log="mcl_core_log_big_oak", top="mcl_core_log_big_oak_top", leaves="mcl_core_leaves_big_oak", tint=FOLIAGE,
                     door="mcl_doors_door_dark_oak", trapdoor="mcl_doors_trapdoor_dark_oak", sapling="mcl_core_sapling_big_oak"),
    "acacia": dict(planks="default_acacia_wood", log="default_acacia_tree", top="default_acacia_tree_top", leaves="default_acacia_leaves", tint=FOLIAGE,
                   door="mcl_doors_door_acacia", trapdoor="mcl_doors_trapdoor_acacia", sapling="default_acacia_sapling"),
}

WOOL = {"white": "wool_white", "orange": "wool_orange", "magenta": "wool_magenta", "light_blue": "mcl_wool_light_blue",
        "yellow": "wool_yellow", "lime": "mcl_wool_lime", "pink": "wool_pink", "gray": "wool_dark_grey",
        "light_gray": "wool_grey", "cyan": "wool_cyan", "purple": "wool_violet", "blue": "wool_blue",
        "brown": "wool_brown", "green": "wool_dark_green", "red": "wool_red", "black": "wool_black"}
MCL_COLOR = {c: c for c in WOOL} | {"gray": "grey", "light_gray": "silver"}
GLASS_COLOR = MCL_COLOR | {"gray": "gray"}

FIXED = {
    "andesite": "mcl_core_andesite", "polished_andesite": "mcl_core_andesite_smooth",
    "diorite": "mcl_core_diorite", "polished_diorite": "mcl_core_diorite_smooth",
    "granite": "mcl_core_granite", "polished_granite": "mcl_core_granite_smooth",
    "stone": "default_stone", "smooth_stone": "mcl_stairs_stone_slab_top", "cobblestone": "default_cobble",
    "mossy_cobblestone": "default_mossycobble", "stone_bricks": "default_stone_brick",
    "mossy_stone_bricks": "mcl_core_stonebrick_mossy", "cracked_stone_bricks": "mcl_core_stonebrick_cracked",
    "chiseled_stone_bricks": "mcl_core_stonebrick_carved", "bricks": "default_brick", "bedrock": "mcl_core_bedrock",
    "dirt": "default_dirt", "coarse_dirt": "mcl_core_coarse_dirt", "gravel": "default_gravel",
    "sand": "default_sand", "red_sand": "mcl_core_red_sand", "snow": "default_snow", "snow_block": "default_snow",
    "ice": "default_ice", "packed_ice": "mcl_core_ice_packed", "glass": "default_glass", "glass_pane": "default_glass",
    "iron_bars": "xpanes_pane_iron", "glowstone": "mcl_nether_glowstone", "prismarine_bricks": "mcl_ocean_prismarine_bricks",
    "coal_block": "default_coal_block", "gold_block": "default_gold_block", "lapis_block": "mcl_core_lapis_block",
    "redstone_block": "redstone_redstone_block", "coal_ore": "mcl_core_coal_ore", "iron_ore": "mcl_core_iron_ore",
    "gold_ore": "mcl_core_gold_ore", "lapis_ore": "mcl_core_lapis_ore", "diamond_ore": "mcl_core_diamond_ore",
    "redstone_ore": "mcl_core_redstone_ore", "note_block": "mesecons_noteblock", "cobweb": "mcl_core_web",
    "ladder": "default_ladder", "cauldron": "mcl_cauldrons_cauldron_side",
    "rail": "default_rail", "powered_rail": "mcl_minecarts_rail_golden", "detector_rail": "mcl_minecarts_rail_detector",
    "torch": "default_torch_on_floor", "wall_torch": "default_torch_on_floor",
    "redstone_torch": "jeija_torches_on", "redstone_wall_torch": "jeija_torches_on",
    "dandelion": "flowers_dandelion_yellow", "poppy": "mcl_flowers_poppy", "azure_bluet": "mcl_flowers_azure_bluet",
    "blue_orchid": "mcl_flowers_blue_orchid", "cornflower": "mcl_flowers_cornflower", "oxeye_daisy": "mcl_flowers_oxeye_daisy",
    "lily_of_the_valley": "mcl_flowers_lily_of_the_valley", "orange_tulip": "flowers_tulip", "red_tulip": "mcl_flowers_tulip_red",
    "brown_mushroom": "farming_mushroom_brown", "red_mushroom": "farming_mushroom_red", "dead_bush": "default_dry_shrub",
    "lily_pad": "flowers_waterlily", "vine": "mcl_core_vine", "white_terracotta": "hardened_clay_stained_white",
    "terracotta": "hardened_clay", "glowstone_dust": "mcl_nether_glowstone",
    "brown_mushroom_block": "mcl_mushrooms_mushroom_block_skin_brown", "red_mushroom_block": "mcl_mushrooms_mushroom_block_skin_red",
    "iron_door": "mcl_doors_door_iron", "iron_trapdoor": "doors_trapdoor_steel",
    "stone_button": "default_stone", "stone_pressure_plate": "default_stone",
}
TOP_SIDE = {
    "grass_block": None, "dirt_path": ("mcl_core_grass_path_top", "mcl_core_grass_path_side"),
    "bookshelf": ("mcl_books_bookshelf_top", "default_bookshelf"), "hay_block": ("mcl_farming_hayblock_top", "mcl_farming_hayblock_side"),
    "melon": ("farming_melon_top", "farming_melon_side"), "pumpkin": ("farming_pumpkin_top", "farming_pumpkin_side"),
    "cactus": ("mcl_core_cactus_top", "mcl_core_cactus_side"), "bone_block": ("mcl_core_bone_block_top", "mcl_core_bone_block_side"),
    "sandstone": ("mcl_core_sandstone_top", "mcl_core_sandstone_normal"), "red_sandstone": ("mcl_core_red_sandstone_top", "mcl_core_red_sandstone_normal"),
    "chiseled_sandstone": ("mcl_core_sandstone_top", "mcl_core_sandstone_carved"), "chiseled_red_sandstone": ("mcl_core_red_sandstone_top", "mcl_core_red_sandstone_carved"),
    "cut_sandstone": ("mcl_core_sandstone_top", "mcl_core_sandstone_smooth"), "cut_red_sandstone": ("mcl_core_red_sandstone_top", "mcl_core_red_sandstone_smooth"),
    "smooth_sandstone": ("mcl_core_sandstone_top", "mcl_core_sandstone_top"), "smooth_red_sandstone": ("mcl_core_red_sandstone_top", "mcl_core_red_sandstone_top"),
}
FIRST_FRAME = {"water": "default_water_source_animated", "lava": "default_lava_source_animated"}
TINTED = {"short_grass": ("mcl_flowers_tallgrass", GRASS), "fern": ("mcl_flowers_fern", GRASS), "sugar_cane": ("mcl_core_papyrus", GRASS)}
LAMP = {"side": "jeija_lightstone_gray_off", "lit": "jeija_lightstone_gray_on"}


def recipe(name: str, face: str):
    """Return (sources, tint, op) for a key, or None to leave it to the builder's painter."""
    if name == "grass_block":
        return (["mcl_core_grass_block_top"], GRASS, "tint") if face == "top" else (["default_dirt", "mcl_core_grass_block_side_overlay"], GRASS, "overlay")
    if name in TOP_SIDE:
        top, side = TOP_SIDE[name]
        return ([top if face == "top" else side], None, "copy")
    if name in FIRST_FRAME:
        return ([FIRST_FRAME[name]], None, "frame")
    if name in TINTED:
        f, c = TINTED[name]
        return ([f], c, "tint")
    if name == "redstone_lamp":
        return ([LAMP[face]], None, "copy")
    for color, wool in WOOL.items():
        if name in (f"{color}_wool", f"{color}_carpet"):
            return ([wool], None, "copy")
        if name == f"{color}_concrete":
            return ([f"mcl_colorblocks_concrete_{MCL_COLOR[color]}"], None, "copy")
        if name == f"{color}_concrete_powder":
            return ([f"mcl_colorblocks_concrete_powder_{MCL_COLOR[color]}"], None, "copy")
        if name == f"{color}_terracotta":
            return ([f"hardened_clay_stained_{MCL_COLOR[color]}"], None, "copy")
        if name == f"{color}_glazed_terracotta":
            return ([f"mcl_colorblocks_glazed_terracotta_{MCL_COLOR[color]}"], None, "copy")
        if name in (f"{color}_stained_glass", f"{color}_stained_glass_pane"):
            return ([f"mcl_core_glass_{GLASS_COLOR[color]}"], None, "copy")
    for wood, w in WOODS.items():
        if name.startswith("stripped_") and name[len("stripped_"):] == f"{wood}_log":
            return ([f"mcl_core_stripped_{wood}_{'top' if face == 'top' else 'side'}"], None, "copy")
        if name == f"{wood}_log":
            return ([w["top"] if face == "top" else w["log"]], None, "copy")
        if name == f"{wood}_planks" or name in (f"{wood}_button", f"{wood}_pressure_plate"):
            return ([w["planks"]], None, "copy")
        if name == f"{wood}_leaves":
            return ([w["leaves"]], w["tint"], "tint")
        if name == f"{wood}_door":
            return ([w["door"] + ("_upper" if face == "upper" else "_lower")], None, "copy")
        if name == f"{wood}_trapdoor":
            return ([w["trapdoor"]], None, "copy")
        if name == f"{wood}_sapling":
            return ([w["sapling"]], None, "copy")
    if name == "iron_door":
        return (["mcl_doors_door_iron" + ("_upper" if face == "upper" else "_lower")], None, "copy")
    if name in FIXED:
        return ([FIXED[name]], None, "copy")
    return None


def tint(im: Image.Image, c) -> Image.Image:
    r, g, b, a = im.split()
    gray = Image.merge("RGB", (r, g, b)).convert("L")
    out = Image.merge("RGB", [gray.point(lambda v, k=k: v * k // 255) for k in c])
    out.putalpha(a)
    return out


def main() -> None:
    src = Path(sys.argv[1]).resolve()
    files = {}
    for dirpath, _, names in os.walk(src / "mods"):
        for n in names:
            if n.endswith(".png"):
                files.setdefault(n[:-4], Path(dirpath) / n)
    keys = json.loads((ROOT / "tools" / "texture-keys.json").read_text())
    sheet_tiles, index, credits, left = [], {}, [], []
    for key in keys:
        name, face = key.split("|")
        r = recipe(name, face)
        if r is None:
            left.append(key)
            continue
        sources, color, op = r
        missing = [s for s in sources if s not in files]
        if missing:
            raise SystemExit(f"{key}: no file {missing}")
        ims = [Image.open(files[s]).convert("RGBA") for s in sources]
        im = ims[0].crop((0, 0, TILE, TILE)) if op == "frame" else ims[0]
        if im.size != (TILE, TILE):
            raise SystemExit(f"{key}: {sources[0]} is {im.size}")
        if op == "tint":
            im = tint(im, color)
        elif op == "overlay":
            im = im.copy()
            im.alpha_composite(tint(ims[1], color))
        index[key] = len(sheet_tiles)
        sheet_tiles.append(im)
        rel = [files[s].relative_to(src).as_posix() for s in sources]
        change = {"copy": "", "frame": "first animation frame", "tint": "tinted green", "overlay": "overlay tinted green and laid on the dirt"}[op]
        credits.append(f"| `{key}` | {' + '.join(f'`{p}`' for p in rel)} | {change} |")
    rows = (len(sheet_tiles) + COLS - 1) // COLS
    sheet = Image.new("RGBA", (COLS * TILE, rows * TILE), (0, 0, 0, 0))
    for i, im in enumerate(sheet_tiles):
        sheet.paste(im, ((i % COLS) * TILE, (i // COLS) * TILE))
    out = ROOT / "src" / "pack"
    out.mkdir(exist_ok=True)
    sheet.save(out / "blocks.png", optimize=True)
    (out / "blocks.json").write_text(json.dumps({"tile": TILE, "cols": COLS, "keys": index}, indent=1) + "\n")
    head = (out / "CREDITS.head.md").read_text(encoding="utf-8")
    (out / "CREDITS.md").write_text(head + "\n| Builder texture | Mineclonia file | Change |\n|---|---|---|\n" + "\n".join(credits) + "\n", encoding="utf-8")
    print(f"{len(index)} textures from the pack, {len(left)} painted by the builder: {' '.join(left)}")


if __name__ == "__main__":
    main()
