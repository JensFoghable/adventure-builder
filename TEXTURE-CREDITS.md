# Block textures

`blocks.png` holds the block textures the builder shows. It is built by `tools/build_texture_pack.py` from the
textures of [Mineclonia](https://codeberg.org/mineclonia/mineclonia). This sheet, and only this sheet, is licensed
under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Who made them

- **Pixel Perfection** by Hugh "XSSheep" Rutland, CC BY-SA 4.0:
  <https://www.planetminecraft.com/texture_pack/131pixel-perfection/>
- **Pixel Perfection Legacy** by Nova Wostra, a fan update of Pixel Perfection, CC BY-SA 4.0:
  <https://www.curseforge.com/minecraft/texture-packs/pixel-perfection-legacy>
- **Glazed terracotta** by [MysticTempest](https://github.com/MysticTempest).
- **Mineclonia** contributors, who copied, changed or redid many of these textures. Files Mineclonia does not credit
  to anyone else are CC BY-SA 3.0 there, and are used here under CC BY-SA 4.0, as that license allows.

Mineclonia's `LEGAL.md` says its textures are based on Pixel Perfection and Pixel Perfection Legacy and that no
non-free licenses are used. The README of its `mcl_core` folder names "Faithful 1.11" as the source of that folder's
textures and calls them MIT. We could not check which of the two is current. The files used here are 16×16, the size
of Pixel Perfection, and we rely on `LEGAL.md`. If that turns out to be wrong for any file, it should be swapped for
its Pixel Perfection original.

## What was changed

Grass, leaves, ferns and sugar cane are grey in Mineclonia and get their green when the game draws them. Here they
are tinted green once, with Minecraft's default plains colors. The grass block's side is the dirt texture with the
tinted grass overlay laid on top. Water and lava use the first frame of their animation. Everything else is copied
as it is.

## Which file is which

| Builder texture | Mineclonia file | Change |
|---|---|---|
| `acacia_sapling|side` | `mods/ITEMS/mcl_core/textures/default_acacia_sapling.png` |  |
| `andesite|side` | `mods/ITEMS/mcl_core/textures/mcl_core_andesite.png` |  |
| `azure_bluet|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_azure_bluet.png` |  |
| `bedrock|side` | `mods/ITEMS/mcl_core/textures/mcl_core_bedrock.png` |  |
| `birch_button|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_birch.png` |  |
| `birch_door|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_birch_lower.png` |  |
| `birch_door|upper` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_birch_upper.png` |  |
| `birch_leaves|side` | `mods/ITEMS/mcl_core/textures/mcl_core_leaves_birch.png` | tinted green |
| `birch_log|side` | `mods/ITEMS/mcl_core/textures/mcl_core_log_birch.png` |  |
| `birch_log|top` | `mods/ITEMS/mcl_core/textures/mcl_core_log_birch_top.png` |  |
| `birch_planks|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_birch.png` |  |
| `birch_planks|top` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_birch.png` |  |
| `birch_pressure_plate|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_birch.png` |  |
| `birch_sapling|side` | `mods/ITEMS/mcl_core/textures/mcl_core_sapling_birch.png` |  |
| `birch_trapdoor|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_trapdoor_birch.png` |  |
| `black_concrete|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_concrete_black.png` |  |
| `black_glazed_terracotta|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_glazed_terracotta_black.png` |  |
| `black_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_black.png` |  |
| `blue_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_blue.png` |  |
| `blue_orchid|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_blue_orchid.png` |  |
| `blue_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_blue.png` |  |
| `bone_block|side` | `mods/ITEMS/mcl_core/textures/mcl_core_bone_block_side.png` |  |
| `bone_block|top` | `mods/ITEMS/mcl_core/textures/mcl_core_bone_block_top.png` |  |
| `bookshelf|side` | `mods/ITEMS/mcl_books/textures/default_bookshelf.png` |  |
| `bookshelf|top` | `mods/ITEMS/mcl_books/textures/mcl_books_bookshelf_top.png` |  |
| `bricks|side` | `mods/ITEMS/mcl_core/textures/default_brick.png` |  |
| `bricks|top` | `mods/ITEMS/mcl_core/textures/default_brick.png` |  |
| `brown_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_brown.png` |  |
| `brown_concrete_powder|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_concrete_powder_brown.png` |  |
| `brown_concrete|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_concrete_brown.png` |  |
| `brown_mushroom_block|side` | `mods/ITEMS/mcl_mushrooms/textures/mcl_mushrooms_mushroom_block_skin_brown.png` |  |
| `brown_mushroom_block|top` | `mods/ITEMS/mcl_mushrooms/textures/mcl_mushrooms_mushroom_block_skin_brown.png` |  |
| `brown_mushroom|side` | `mods/ITEMS/mcl_mushrooms/textures/farming_mushroom_brown.png` |  |
| `brown_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_brown.png` |  |
| `cactus|side` | `mods/ITEMS/mcl_core/textures/mcl_core_cactus_side.png` |  |
| `cactus|top` | `mods/ITEMS/mcl_core/textures/mcl_core_cactus_top.png` |  |
| `cauldron|side` | `mods/ITEMS/mcl_cauldrons/textures/mcl_cauldrons_cauldron_side.png` |  |
| `chiseled_red_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_red_sandstone_carved.png` |  |
| `chiseled_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_carved.png` |  |
| `chiseled_sandstone|top` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_top.png` |  |
| `chiseled_stone_bricks|side` | `mods/ITEMS/mcl_core/textures/mcl_core_stonebrick_carved.png` |  |
| `coal_block|side` | `mods/ITEMS/mcl_core/textures/default_coal_block.png` |  |
| `coal_ore|side` | `mods/ITEMS/mcl_core/textures/mcl_core_coal_ore.png` |  |
| `coarse_dirt|side` | `mods/ITEMS/mcl_core/textures/mcl_core_coarse_dirt.png` |  |
| `cobblestone|side` | `mods/ITEMS/mcl_core/textures/default_cobble.png` |  |
| `cobblestone|top` | `mods/ITEMS/mcl_core/textures/default_cobble.png` |  |
| `cobweb|side` | `mods/ITEMS/mcl_core/textures/mcl_core_web.png` |  |
| `cornflower|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_cornflower.png` |  |
| `cracked_stone_bricks|side` | `mods/ITEMS/mcl_core/textures/mcl_core_stonebrick_cracked.png` |  |
| `cut_red_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_red_sandstone_smooth.png` |  |
| `cut_red_sandstone|top` | `mods/ITEMS/mcl_core/textures/mcl_core_red_sandstone_top.png` |  |
| `cut_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_smooth.png` |  |
| `cut_sandstone|top` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_top.png` |  |
| `cyan_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_cyan.png` |  |
| `dandelion|side` | `mods/ITEMS/mcl_flowers/textures/flowers_dandelion_yellow.png` |  |
| `dark_oak_door|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_dark_oak_lower.png` |  |
| `dark_oak_door|upper` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_dark_oak_upper.png` |  |
| `dark_oak_leaves|side` | `mods/ITEMS/mcl_core/textures/mcl_core_leaves_big_oak.png` | tinted green |
| `dark_oak_log|side` | `mods/ITEMS/mcl_core/textures/mcl_core_log_big_oak.png` |  |
| `dark_oak_log|top` | `mods/ITEMS/mcl_core/textures/mcl_core_log_big_oak_top.png` |  |
| `dark_oak_planks|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_big_oak.png` |  |
| `dark_oak_planks|top` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_big_oak.png` |  |
| `dark_oak_pressure_plate|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_big_oak.png` |  |
| `dark_oak_trapdoor|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_trapdoor_dark_oak.png` |  |
| `dead_bush|side` | `mods/ITEMS/mcl_core/textures/default_dry_shrub.png` |  |
| `detector_rail|side` | `mods/ENTITIES/mcl_minecarts/textures/mcl_minecarts_rail_detector.png` |  |
| `diamond_ore|side` | `mods/ITEMS/mcl_core/textures/mcl_core_diamond_ore.png` |  |
| `diorite|side` | `mods/ITEMS/mcl_core/textures/mcl_core_diorite.png` |  |
| `dirt_path|side` | `mods/ITEMS/mcl_core/textures/mcl_core_grass_path_side.png` |  |
| `dirt_path|top` | `mods/ITEMS/mcl_core/textures/mcl_core_grass_path_top.png` |  |
| `dirt|side` | `mods/ITEMS/mcl_core/textures/default_dirt.png` |  |
| `fern|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_fern.png` | tinted green |
| `glass_pane|side` | `mods/ITEMS/mcl_core/textures/default_glass.png` |  |
| `glass|side` | `mods/ITEMS/mcl_core/textures/default_glass.png` |  |
| `glowstone|side` | `mods/ITEMS/mcl_nether/textures/mcl_nether_glowstone.png` |  |
| `gold_block|side` | `mods/ITEMS/mcl_core/textures/default_gold_block.png` |  |
| `gold_ore|side` | `mods/ITEMS/mcl_core/textures/mcl_core_gold_ore.png` |  |
| `granite|side` | `mods/ITEMS/mcl_core/textures/mcl_core_granite.png` |  |
| `grass_block|side` | `mods/ITEMS/mcl_core/textures/default_dirt.png` + `mods/ITEMS/mcl_core/textures/mcl_core_grass_block_side_overlay.png` | overlay tinted green and laid on the dirt |
| `grass_block|top` | `mods/ITEMS/mcl_core/textures/mcl_core_grass_block_top.png` | tinted green |
| `gravel|side` | `mods/ITEMS/mcl_core/textures/default_gravel.png` |  |
| `green_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_dark_green.png` |  |
| `green_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_dark_green.png` |  |
| `hay_block|side` | `mods/ITEMS/mcl_farming/textures/mcl_farming_hayblock_side.png` |  |
| `hay_block|top` | `mods/ITEMS/mcl_farming/textures/mcl_farming_hayblock_top.png` |  |
| `ice|side` | `mods/ITEMS/mcl_core/textures/default_ice.png` |  |
| `iron_bars|side` | `mods/ITEMS/mcl_panes/textures/xpanes_pane_iron.png` |  |
| `iron_door|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_iron_lower.png` |  |
| `iron_door|upper` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_iron_upper.png` |  |
| `iron_ore|side` | `mods/ITEMS/mcl_core/textures/mcl_core_iron_ore.png` |  |
| `iron_trapdoor|side` | `mods/ITEMS/mcl_doors/textures/doors_trapdoor_steel.png` |  |
| `jungle_button|side` | `mods/ITEMS/mcl_core/textures/default_junglewood.png` |  |
| `jungle_door|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_jungle_lower.png` |  |
| `jungle_door|upper` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_jungle_upper.png` |  |
| `jungle_leaves|side` | `mods/ITEMS/mcl_core/textures/default_jungleleaves.png` | tinted green |
| `jungle_log|side` | `mods/ITEMS/mcl_core/textures/default_jungletree.png` |  |
| `jungle_log|top` | `mods/ITEMS/mcl_core/textures/default_jungletree_top.png` |  |
| `jungle_planks|side` | `mods/ITEMS/mcl_core/textures/default_junglewood.png` |  |
| `jungle_planks|top` | `mods/ITEMS/mcl_core/textures/default_junglewood.png` |  |
| `jungle_trapdoor|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_trapdoor_jungle.png` |  |
| `ladder|side` | `mods/ITEMS/mcl_core/textures/default_ladder.png` |  |
| `lapis_block|side` | `mods/ITEMS/mcl_core/textures/mcl_core_lapis_block.png` |  |
| `lapis_ore|side` | `mods/ITEMS/mcl_core/textures/mcl_core_lapis_ore.png` |  |
| `lava|side` | `mods/ITEMS/mcl_core/textures/default_lava_source_animated.png` | first animation frame |
| `light_blue_carpet|side` | `mods/ITEMS/mcl_wool/textures/mcl_wool_light_blue.png` |  |
| `light_blue_wool|side` | `mods/ITEMS/mcl_wool/textures/mcl_wool_light_blue.png` |  |
| `light_gray_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_grey.png` |  |
| `light_gray_concrete|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_concrete_silver.png` |  |
| `light_gray_stained_glass_pane|side` | `mods/ITEMS/mcl_core/textures/mcl_core_glass_silver.png` |  |
| `light_gray_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_grey.png` |  |
| `lily_of_the_valley|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_lily_of_the_valley.png` |  |
| `lily_pad|side` | `mods/ITEMS/mcl_flowers/textures/flowers_waterlily.png` |  |
| `magenta_glazed_terracotta|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_glazed_terracotta_magenta.png` |  |
| `melon|side` | `mods/ITEMS/mcl_farming/textures/farming_melon_side.png` |  |
| `melon|top` | `mods/ITEMS/mcl_farming/textures/farming_melon_top.png` |  |
| `mossy_cobblestone|side` | `mods/ITEMS/mcl_core/textures/default_mossycobble.png` |  |
| `mossy_cobblestone|top` | `mods/ITEMS/mcl_core/textures/default_mossycobble.png` |  |
| `mossy_stone_bricks|side` | `mods/ITEMS/mcl_core/textures/mcl_core_stonebrick_mossy.png` |  |
| `mossy_stone_bricks|top` | `mods/ITEMS/mcl_core/textures/mcl_core_stonebrick_mossy.png` |  |
| `note_block|side` | `mods/ITEMS/REDSTONE/mcl_noteblock/textures/mesecons_noteblock.png` |  |
| `oak_button|side` | `mods/ITEMS/mcl_core/textures/default_wood.png` |  |
| `oak_door|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_wood_lower.png` |  |
| `oak_door|upper` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_wood_upper.png` |  |
| `oak_leaves|side` | `mods/ITEMS/mcl_core/textures/default_leaves.png` | tinted green |
| `oak_log|side` | `mods/ITEMS/mcl_core/textures/default_tree.png` |  |
| `oak_log|top` | `mods/ITEMS/mcl_core/textures/default_tree_top.png` |  |
| `oak_planks|side` | `mods/ITEMS/mcl_core/textures/default_wood.png` |  |
| `oak_planks|top` | `mods/ITEMS/mcl_core/textures/default_wood.png` |  |
| `oak_pressure_plate|side` | `mods/ITEMS/mcl_core/textures/default_wood.png` |  |
| `oak_trapdoor|side` | `mods/ITEMS/mcl_doors/textures/doors_trapdoor.png` |  |
| `orange_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_orange.png` |  |
| `orange_tulip|side` | `mods/ITEMS/mcl_flowers/textures/flowers_tulip.png` |  |
| `orange_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_orange.png` |  |
| `oxeye_daisy|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_oxeye_daisy.png` |  |
| `packed_ice|side` | `mods/ITEMS/mcl_core/textures/mcl_core_ice_packed.png` |  |
| `pink_concrete|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_concrete_pink.png` |  |
| `polished_andesite|side` | `mods/ITEMS/mcl_core/textures/mcl_core_andesite_smooth.png` |  |
| `polished_andesite|top` | `mods/ITEMS/mcl_core/textures/mcl_core_andesite_smooth.png` |  |
| `polished_diorite|side` | `mods/ITEMS/mcl_core/textures/mcl_core_diorite_smooth.png` |  |
| `polished_diorite|top` | `mods/ITEMS/mcl_core/textures/mcl_core_diorite_smooth.png` |  |
| `polished_granite|side` | `mods/ITEMS/mcl_core/textures/mcl_core_granite_smooth.png` |  |
| `polished_granite|top` | `mods/ITEMS/mcl_core/textures/mcl_core_granite_smooth.png` |  |
| `poppy|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_poppy.png` |  |
| `powered_rail|side` | `mods/ENTITIES/mcl_minecarts/textures/mcl_minecarts_rail_golden.png` |  |
| `prismarine_bricks|side` | `mods/ITEMS/mcl_ocean/textures/mcl_ocean_prismarine_bricks.png` |  |
| `prismarine_bricks|top` | `mods/ITEMS/mcl_ocean/textures/mcl_ocean_prismarine_bricks.png` |  |
| `pumpkin|side` | `mods/ITEMS/mcl_farming/textures/farming_pumpkin_side.png` |  |
| `pumpkin|top` | `mods/ITEMS/mcl_farming/textures/farming_pumpkin_top.png` |  |
| `rail|side` | `mods/ENTITIES/mcl_minecarts/textures/default_rail.png` |  |
| `red_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_red.png` |  |
| `red_glazed_terracotta|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_glazed_terracotta_red.png` |  |
| `red_mushroom_block|side` | `mods/ITEMS/mcl_mushrooms/textures/mcl_mushrooms_mushroom_block_skin_red.png` |  |
| `red_mushroom_block|top` | `mods/ITEMS/mcl_mushrooms/textures/mcl_mushrooms_mushroom_block_skin_red.png` |  |
| `red_mushroom|side` | `mods/ITEMS/mcl_mushrooms/textures/farming_mushroom_red.png` |  |
| `red_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_red_sandstone_normal.png` |  |
| `red_sandstone|top` | `mods/ITEMS/mcl_core/textures/mcl_core_red_sandstone_top.png` |  |
| `red_tulip|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_tulip_red.png` |  |
| `red_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_red.png` |  |
| `redstone_block|side` | `mods/ITEMS/REDSTONE/mcl_redstone/textures/redstone_redstone_block.png` |  |
| `redstone_lamp|lit` | `mods/ITEMS/REDSTONE/mcl_redstone_lamp/textures/jeija_lightstone_gray_on.png` |  |
| `redstone_lamp|side` | `mods/ITEMS/REDSTONE/mcl_redstone_lamp/textures/jeija_lightstone_gray_off.png` |  |
| `redstone_ore|side` | `mods/ITEMS/mcl_core/textures/mcl_core_redstone_ore.png` |  |
| `redstone_torch|side` | `mods/ITEMS/REDSTONE/mcl_redstone_torch/textures/jeija_torches_on.png` |  |
| `redstone_wall_torch|side` | `mods/ITEMS/REDSTONE/mcl_redstone_torch/textures/jeija_torches_on.png` |  |
| `sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_normal.png` |  |
| `sandstone|top` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_top.png` |  |
| `sand|side` | `mods/ITEMS/mcl_core/textures/default_sand.png` |  |
| `short_grass|side` | `mods/ITEMS/mcl_flowers/textures/mcl_flowers_tallgrass.png` | tinted green |
| `smooth_red_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_red_sandstone_top.png` |  |
| `smooth_sandstone|side` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_top.png` |  |
| `smooth_sandstone|top` | `mods/ITEMS/mcl_core/textures/mcl_core_sandstone_top.png` |  |
| `snow_block|side` | `mods/ITEMS/mcl_core/textures/default_snow.png` |  |
| `snow|side` | `mods/ITEMS/mcl_core/textures/default_snow.png` |  |
| `spruce_door|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_spruce_lower.png` |  |
| `spruce_door|upper` | `mods/ITEMS/mcl_doors/textures/mcl_doors_door_spruce_upper.png` |  |
| `spruce_leaves|side` | `mods/ITEMS/mcl_core/textures/mcl_core_leaves_spruce.png` | tinted green |
| `spruce_log|side` | `mods/ITEMS/mcl_core/textures/mcl_core_log_spruce.png` |  |
| `spruce_log|top` | `mods/ITEMS/mcl_core/textures/mcl_core_log_spruce_top.png` |  |
| `spruce_planks|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_spruce.png` |  |
| `spruce_planks|top` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_spruce.png` |  |
| `spruce_pressure_plate|side` | `mods/ITEMS/mcl_core/textures/mcl_core_planks_spruce.png` |  |
| `spruce_sapling|side` | `mods/ITEMS/mcl_core/textures/mcl_core_sapling_spruce.png` |  |
| `spruce_trapdoor|side` | `mods/ITEMS/mcl_doors/textures/mcl_doors_trapdoor_spruce.png` |  |
| `stone_bricks|side` | `mods/ITEMS/mcl_core/textures/default_stone_brick.png` |  |
| `stone_bricks|top` | `mods/ITEMS/mcl_core/textures/default_stone_brick.png` |  |
| `stone_button|side` | `mods/ITEMS/mcl_core/textures/default_stone.png` |  |
| `stone|side` | `mods/ITEMS/mcl_core/textures/default_stone.png` |  |
| `stone|top` | `mods/ITEMS/mcl_core/textures/default_stone.png` |  |
| `stripped_birch_log|side` | `mods/ITEMS/mcl_core/textures/mcl_core_stripped_birch_side.png` |  |
| `stripped_birch_log|top` | `mods/ITEMS/mcl_core/textures/mcl_core_stripped_birch_top.png` |  |
| `stripped_oak_log|side` | `mods/ITEMS/mcl_core/textures/mcl_core_stripped_oak_side.png` |  |
| `stripped_oak_log|top` | `mods/ITEMS/mcl_core/textures/mcl_core_stripped_oak_top.png` |  |
| `sugar_cane|side` | `mods/ITEMS/mcl_core/textures/mcl_core_papyrus.png` | tinted green |
| `torch|side` | `mods/ITEMS/mcl_torches/textures/default_torch_on_floor.png` |  |
| `vine|side` | `mods/ITEMS/mcl_core/textures/mcl_core_vine.png` |  |
| `wall_torch|side` | `mods/ITEMS/mcl_torches/textures/default_torch_on_floor.png` |  |
| `water|side` | `mods/ITEMS/mcl_core/textures/default_water_source_animated.png` | first animation frame |
| `white_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_white.png` |  |
| `white_concrete|side` | `mods/ITEMS/mcl_colorblocks/textures/mcl_colorblocks_concrete_white.png` |  |
| `white_terracotta|side` | `mods/ITEMS/mcl_colorblocks/textures/hardened_clay_stained_white.png` |  |
| `white_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_white.png` |  |
| `yellow_carpet|side` | `mods/ITEMS/mcl_wool/textures/wool_yellow.png` |  |
| `yellow_wool|side` | `mods/ITEMS/mcl_wool/textures/wool_yellow.png` |  |
