"""Turn an Adventure Builder file into an adventure world and the pool data that goes with it.

    python -I adventure_to_world.py <file.adventure.json> [--version 1] [--weight 10] [--out DIR] [--mce-cli PATH]

The frame follows the original adventures: a border ring at the plate edge, an invisible deck over the ring,
a blend ring around the visible hole, and a shell of bedrock and invisible blocks around and under the dug space.
The frame goes through MCeToJava like every other world here; the author's blocks, the chest carrier and the mobs
are then written as Java states, and every written cell is read back and compared.

Writes <out>/<slug>/: <templateId>.zip, <templateId>.json (adventure-chests definition), pool-entry.json,
footprints-entry.json, chest-blocks-entry.json, hostile-entry.json and report.md. Deploys nothing.
"""
import argparse
import base64
import collections
import hashlib
import importlib.util
import json
import math
import os
import random
import re
import sys
import tempfile
import uuid
import zipfile

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, REPO)
sys.path.insert(0, os.path.join(REPO, "community-worlds"))
import adventure_mobs as A  # noqa: E402
from ingest_lib import Budget, RegionWriter, iter_chunks, read_entry  # noqa: E402
import ingest_world as IW  # noqa: E402

spec = importlib.util.spec_from_file_location("make_world", os.path.join(REPO, "docs", "ideer", "world-spike", "make_world.py"))
MW = importlib.util.module_from_spec(spec)
spec.loader.exec_module(MW)

BLOCKS_JSON = os.path.join(REPO, "MCeToJava", "src", "MCeToJava", "Data", "blocks_bedrock.json")
ALLOWED_BLOCKS = set(json.load(open(os.path.join(REPO, "community-worlds", "allowed_blocks.json"), encoding="utf-8"))["blocks"])
CARRIER = {
    "COMMON": ("minecraft:ochre_froglight", {"axis": "x"}),
    "UNCOMMON": ("minecraft:ochre_froglight", {"axis": "z"}),
    "RARE": ("minecraft:verdant_froglight", {"axis": "x"}),
    "EPIC": ("minecraft:pearlescent_froglight", {"axis": "x"}),
    "LEGENDARY": ("minecraft:pearlescent_froglight", {"axis": "z"}),
}
HOSTILE = {"minecraft:zombie", "minecraft:husk", "minecraft:drowned", "minecraft:skeleton", "minecraft:stray", "minecraft:spider",
           "minecraft:cave_spider", "minecraft:creeper", "minecraft:slime", "minecraft:witch", "minecraft:silverfish"}
OFFSET = 35
S = OFFSET - 1
AIR = "minecraft:air"
STAMP = (2026, 1, 1, 0, 0, 0)


def parse_state(text):
    if "[" not in text:
        return text, {}
    name, rest = text.split("[", 1)
    props = {}
    for part in rest.rstrip("]").split(","):
        if "=" in part:
            k, v = part.split("=", 1)
            props[k.strip()] = v.strip()
    return name, props


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "adventure"


class Fail(Exception):
    pass


def load(path):
    with open(path, encoding="utf-8") as fh:
        adv = json.load(fh)
    if adv.get("format") != "earthforge-adventure" or adv.get("version") != 1:
        raise Fail("not an Adventure Builder file")
    plate = adv["plate"]
    W, D = plate["ring"]
    hx, hz = plate["opening"]
    if (W, D) not in ((12, 12), (16, 16), (20, 20)) or hx < 2 or hz < 2 or hx > W - 4 or hz > D - 4 or hx % 2 or hz % 2:
        raise Fail(f"plate {W}x{D} with a {hx}x{hz} hole is not a size this tool builds")
    if not (4 <= plate["depth"] <= 20 and 1 <= plate["height"] <= 20):
        raise Fail("depth or height out of range")
    if not str(adv["meta"].get("author", "")).strip():
        raise Fail("the adventure has no author; the builder's player name goes under Made by")
    if not adv.get("chest"):
        raise Fail("the adventure has no chest")
    check_actions(adv)
    return adv


MOBS = {"minecraft:" + n for n in ("zombie", "skeleton", "spider", "creeper", "pig", "cow", "mooshroom", "sheep", "chicken", "rabbit",
                                   "wolf", "cat", "horse", "llama", "squid", "villager", "iron_golem", "minecart")}
SOUNDS = {"minecraft:" + n for n in ("block.piston.extend", "block.stone.break", "block.glass.break", "entity.player.levelup",
                                     "entity.zombie.ambient", "entity.generic.explode", "entity.creeper.primed", "block.note_block.pling")}
STATE_RE = re.compile(r"^[a-z0-9_.:/\-\[\]=,]{1,200}$")


def entity(ident, x, y, z, rng):
    if ident == "minecraft:minecart":
        rider = A.make_entity("minecraft:pig", x, y, z, rng, {"Invulnerable": A.Tag(A.BYTE, 1)})
        return A.make_entity(ident, x, y, z, rng, {"Invulnerable": A.Tag(A.BYTE, 1), "Passengers": A.Tag(A.LIST, (A.COMPOUND, [rider]))})
    return A.make_entity(ident, x, y, z, rng)


def check_actions(adv):
    p = adv["plate"]
    W, D = p["ring"]
    hx, hz = p["opening"]

    def inside(pos, what):
        if not (isinstance(pos, list) and len(pos) == 3 and all(isinstance(v, (int, float)) and math.isfinite(v) for v in pos)):
            raise Fail(f"{what} has a bad position")
        x, y, z = math.floor(pos[0]), math.floor(pos[1]), math.floor(pos[2])
        if not (-W // 2 <= x < W // 2 and -D // 2 <= z < D // 2 and -p["depth"] < y <= p["height"]):
            raise Fail(f"{what} at {pos} is outside the plate")
        if y == 0 and not (-hx // 2 <= x < hx // 2 and -hz // 2 <= z < hz // 2):
            raise Fail(f"{what} at {pos} is in the deck")

    def state(text, what):
        if not isinstance(text, str) or not STATE_RE.match(text):
            raise Fail(f"{what} is not a block state")
        return parse_state(text)[0]

    for m in adv["mobs"]:
        if m.get("id") not in MOBS:
            raise Fail(f"mob {m.get('id')!r} is not one the server and the phones support")
        inside(m.get("pos"), f"mob {m['id']}")

    def act(a, where):
        if not isinstance(a, dict) or len(a) != 1:
            raise Fail(f"{where}: an action must have exactly one kind")
        (kind, v), = a.items()
        if kind == "chest":
            if where == "start":
                raise Fail("the chest can only be shown by a trigger")
        elif kind == "setBlocks":
            cells = v.get("cells") if isinstance(v, dict) else None
            if not isinstance(cells, list) or not 1 <= len(cells) <= 512:
                raise Fail(f"{where}: setBlocks needs 1 to 512 cells")
            for c in cells:
                name = state(c.get("block"), f"{where}: setBlocks block")
                if name not in ALLOWED_BLOCKS and name not in (AIR, "minecraft:cave_air"):
                    raise Fail(f"{where}: setBlocks uses {name}, which the converter does not allow")
                inside(c.get("pos"), f"{where}: setBlocks cell")
        elif kind == "summon":
            if not isinstance(v, dict) or v.get("entity") not in MOBS:
                raise Fail(f"{where}: summon of {v.get('entity') if isinstance(v, dict) else v!r} is not allowed")
            inside(v.get("pos"), f"{where}: summon")
        elif kind == "sound":
            if not isinstance(v, dict) or v.get("sound") not in SOUNDS:
                raise Fail(f"{where}: sound {v.get('sound') if isinstance(v, dict) else v!r} is not one the phones can play")
            for k in ("volume", "pitch"):
                if k in v and not (isinstance(v[k], (int, float)) and 0 < v[k] <= 4):
                    raise Fail(f"{where}: sound {k} must be above 0 and at most 4")
            inside(v.get("pos"), f"{where}: sound")
        else:
            raise Fail(f"{where}: unknown action {kind!r}")

    for a in adv.get("start", []):
        act(a, "start")
    for r in adv["rules"]:
        rid = r.get("id")
        if not isinstance(rid, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,32}", rid):
            raise Fail(f"trigger id {rid!r} must be 1 to 32 letters, digits, - or _")
        when = r.get("when") or {}
        if not set(when) <= {"blocks", "mobsCleared"} or not when:
            raise Fail(f"trigger {rid}: unknown or missing condition")
        b = when.get("blocks")
        if b is not None:
            if not isinstance(b.get("cells"), list) or not 1 <= len(b["cells"]) <= 256:
                raise Fail(f"trigger {rid}: block checks need 1 to 256 cells")
            for c in b["cells"]:
                want = c.get("is", c.get("not"))
                for w in (want if isinstance(want, list) else [want]):
                    state(w, f"trigger {rid}: block check")
                inside(c.get("pos"), f"trigger {rid}: block check")
        mc = when.get("mobsCleared")
        if mc is not None and mc is not True:
            if not (isinstance(mc, dict) and isinstance(mc.get("within"), list) and len(mc["within"]) == 2):
                raise Fail(f"trigger {rid}: bad mobsCleared")
            for c in mc["within"]:
                inside(c, f"trigger {rid}: mob area corner")
        if not isinstance(r.get("then"), list) or not 1 <= len(r["then"]) <= 64:
            raise Fail(f"trigger {rid}: needs 1 to 64 actions")
        for a in r["then"]:
            act(a, f"trigger {rid}")


def geometry(adv):
    p = adv["plate"]
    W, D = p["ring"]
    hx, hz = p["opening"]
    g = {
        "x0": -W // 2, "x1": W // 2 - 1, "z0": -D // 2, "z1": D // 2 - 1,
        "hx0": -hx // 2, "hx1": hx // 2 - 1, "hz0": -hz // 2, "hz1": hz // 2 - 1,
        "minY": -p["depth"], "maxY": p["height"],
    }
    g["in_ring"] = lambda x, z: g["x0"] <= x <= g["x1"] and g["z0"] <= z <= g["z1"]
    g["in_hole"] = lambda x, z: g["hx0"] <= x <= g["hx1"] and g["hz0"] <= z <= g["hz1"]
    return g


def frame_blocks(reg, g):
    """Bedrock-format frame cells for the Project Earth JSON, keyed by world position."""
    out = {}

    def put(x, y, z, name):
        out[(x, y, z)] = (name, reg.data(name))

    for x in range(g["x0"] - 2, g["x1"] + 3):
        for z in range(g["z0"] - 2, g["z1"] + 3):
            d = max(g["x0"] - x, x - g["x1"], g["z0"] - z, z - g["z1"], 0)
            if d == 0:
                edge = x in (g["x0"], g["x1"]) or z in (g["z0"], g["z1"])
                if edge:
                    put(x, S, z, "minecraft:border_constraint")
                elif not g["in_hole"](x, z):
                    near = g["hx0"] - 1 <= x <= g["hx1"] + 1 and g["hz0"] - 1 <= z <= g["hz1"] + 1
                    put(x, S, z, "minecraft:blend_constraint" if near else "minecraft:invisible_constraint")
            for y in range(S + g["minY"], S):
                if d == 1:
                    put(x, y, z, "minecraft:bedrock")
                elif d == 2:
                    put(x, y, z, "minecraft:invisible_constraint")
            put(x, S + g["minY"] - 1, z, "minecraft:invisible_constraint")
    return out


def content_cells(adv, g):
    """Every Java cell the author owns, air included, in world coordinates."""
    pal = adv["blocks"]["palette"]
    given = {(c[0], c[1], c[2]): pal[c[3]] for c in adv["blocks"]["cells"]}
    out = {}
    for x in range(g["x0"], g["x1"] + 1):
        for z in range(g["z0"], g["z1"] + 1):
            hole = g["in_hole"](x, z)
            for y in range(g["minY"], g["maxY"] + 1):
                if y == 0 and not hole:
                    continue
                state = given.get((x, y, z), AIR)
                if state == "deck":
                    continue
                out[(x, S + y, z)] = state
    return out


def check_blocks(cells):
    bad = sorted({parse_state(s)[0] for s in cells.values() if s != AIR and parse_state(s)[0] not in ALLOWED_BLOCKS})
    if bad:
        raise Fail("blocks the converter does not know: " + ", ".join(bad))


def project_earth_json(reg, frame, g, template_id):
    MW.CHUNKS_Y = range(0, 4)
    blocks = dict(frame)
    model = {"format_version": 1, "isNight": False, "entities": [], "blockEntities": [], "sub_chunks": MW.to_subchunks(blocks)}
    size = 16 if max(g["x1"] - g["x0"], g["z1"] - g["z0"]) + 1 <= 16 else 32
    return {
        "id": str(uuid.uuid5(uuid.UUID(template_id), "plate")), "eTag": "builder",
        "lastUpdated": "2026-01-01T00:00:00Z", "isModified": False, "locked": False, "numberOfBlocks": len(blocks),
        "requiredLevel": 0, "templateId": template_id, "type": "Survival",
        "model": base64.b64encode(json.dumps(model, separators=(",", ":")).encode()).decode(),
        "offset": {"x": 0, "y": OFFSET, "z": 0}, "dimension": {"x": size, "z": size},
        "blocksPerMeter": 1.0, "surfaceOrientation": "Horizontal", "order": 0,
    }


def write_section(section, writes):
    palette, indices = A.section_indices(section.value)
    if palette is None:
        raise Fail("a section has no block states")
    for (x, y, z), (name, props) in writes:
        idx = next((i for i, p in enumerate(palette) if A.same_entry(p, name, props or None)), None)
        if idx is None:
            palette.append(A.palette_entry(name, props or None))
            idx = len(palette) - 1
        indices[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)] = idx
    used = sorted(set(indices))
    remap = {old: new for new, old in enumerate(used)}
    palette = [palette[i] for i in used]
    indices = [remap[i] for i in indices]
    bs = section.value["block_states"]
    bs.value["palette"] = A.Tag(A.LIST, (A.COMPOUND, palette))
    if len(palette) == 1:
        bs.value.pop("data", None)
    else:
        bs.value["data"] = A.Tag(A.LONG_ARRAY, A.pack_indices(indices, max(4, (len(palette) - 1).bit_length())))


def build_zip(src, dst, cells, chest, mobs, template_id):
    by_chunk = collections.defaultdict(lambda: collections.defaultdict(list))
    for (x, y, z), state in cells.items():
        name, props = parse_state(state)
        by_chunk[(x >> 4, z >> 4)][y >> 4].append(((x, y, z), (name, props)))
    cx, cy, cz = chest
    by_chunk[(cx >> 4, cz >> 4)][cy >> 4].append(((cx, cy, cz), CARRIER_STATE))
    rng = random.Random(template_id)
    ents = collections.defaultdict(lambda: collections.defaultdict(list))
    for ident, x, y, z in mobs:
        mx, mz = math.floor(x) >> 4, math.floor(z) >> 4
        rx, rz = A.region_for(mx, mz)
        ents[f"entities/r.{rx}.{rz}.mca"][(mx & 31) + (mz & 31) * 32].append((ident, x, y, z, mx, mz))
    done = set()
    budget = Budget()
    with zipfile.ZipFile(src) as zi, zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zo:
        for name in sorted(IW.REQUIRED):
            data = read_entry(zi, name, IW.MAX_ENTRY_BYTES)
            if name == "buildplate_metadata.json":
                data = json.dumps(json.loads(data), separators=(",", ":")).encode()
            else:
                rx, rz = (int(v) for v in name.split("/r.")[1][:-4].split("."))
                rw = RegionWriter()
                pending = dict(ents.get(name, {}))
                for slot, root in iter_chunks(data, budget):
                    ccx, ccz = rx * 32 + (slot & 31), rz * 32 + (slot >> 5)
                    if name.startswith("region/") and (ccx, ccz) in by_chunk:
                        secs = {s.value["Y"].value: s for s in root["sections"].value[1]}
                        for sy, writes in by_chunk[(ccx, ccz)].items():
                            if sy not in secs:
                                raise Fail(f"no section at y {sy * 16} in chunk {ccx},{ccz}")
                            write_section(secs[sy], writes)
                        done.add((ccx, ccz))
                    if name.startswith("entities/"):
                        root["Entities"] = A.Tag(A.LIST, (A.COMPOUND, [entity(i, x, y, z, rng) for i, x, y, z, _, _ in pending.pop(slot, [])]))
                    rw.add(slot, A.write_nbt("", root))
                    del root
                for slot, items in pending.items():
                    mx, mz = items[0][4], items[0][5]
                    root = {"Position": A.Tag(A.INT_ARRAY, [mx, mz]), "DataVersion": A.Tag(A.INT, 3700),
                            "Entities": A.Tag(A.LIST, (A.COMPOUND, [entity(i, x, y, z, rng) for i, x, y, z, _, _ in items]))}
                    rw.add(slot, A.write_nbt("", root))
                data = rw.finish()
            zo.writestr(zipfile.ZipInfo(name, STAMP), data, zipfile.ZIP_DEFLATED)
    missing = set(by_chunk) - done
    if missing:
        raise Fail(f"chunks missing from the converted world: {sorted(missing)}")


def read_back(path):
    """{(x, y, z): (name, props)} for every cell of the region chunks, plus the entities."""
    cells = {}
    entities = []
    with zipfile.ZipFile(path) as z:
        for name in sorted(IW.REQUIRED - {"buildplate_metadata.json"}):
            rx, rz = (int(v) for v in name.split("/r.")[1][:-4].split("."))
            for slot, root in iter_chunks(read_entry(z, name, IW.MAX_ENTRY_BYTES)):
                ccx, ccz = rx * 32 + (slot & 31), rz * 32 + (slot >> 5)
                if name.startswith("entities/"):
                    for e in root["Entities"].value[1]:
                        pos = [p.value for p in e.value["Pos"].value[1]]
                        entities.append((e.value["id"].value, pos))
                    continue
                if not (-2 <= ccx <= 1 and -2 <= ccz <= 1):
                    continue
                for s in root["sections"].value[1]:
                    palette, indices = A.section_indices(s.value)
                    if palette is None:
                        continue
                    y0 = s.value["Y"].value * 16
                    decoded = []
                    for p in palette:
                        nm = p.value["Name"].value
                        pr = {k: v.value for k, v in p.value["Properties"].value.items()} if "Properties" in p.value else {}
                        decoded.append((nm, pr))
                    for i, idx in enumerate(indices):
                        cells[(ccx * 16 + (i & 15), y0 + (i >> 8), ccz * 16 + ((i >> 4) & 15))] = decoded[idx]
    return cells, entities


def definition(adv, template_id, g):
    shift = lambda p: [p[0], p[1] + S, p[2]]

    def act(a):
        if "setBlocks" in a:
            return {"setBlocks": {"cells": [{"pos": shift(c["pos"]), "block": c["block"]} for c in a["setBlocks"]["cells"]]}}
        if "summon" in a:
            return {"summon": {"entity": a["summon"]["entity"], "pos": shift(a["summon"]["pos"])}}
        if "sound" in a:
            snd = a["sound"]
            if not re.fullmatch(r"minecraft:[a-z0-9_.]+", str(snd.get("sound", ""))):
                raise Fail(f"not a sound event id: {snd.get('sound')!r}")
            return {"sound": {**snd, "pos": shift(snd["pos"])}}
        return a

    shows = any("chest" in a for r in adv["rules"] for a in r["then"])
    name, props = CARRIER[adv["meta"]["rarity"]]
    chest = {"pos": shift(adv["chest"]["pos"]), "carrier": f"{name}[{','.join(f'{k}={v}' for k, v in props.items())}]"}
    if shows:
        chest["cover"] = adv["chest"].get("cover") or "minecraft:stone"
    rules = []
    for r in adv["rules"]:
        when = {}
        b = r["when"].get("blocks")
        if b:
            when["blocks"] = {"cells": [{**c, "pos": shift(c["pos"])} for c in b["cells"]]}
            if "min" in b:
                when["blocks"]["min"] = b["min"]
            if b.get("latch"):
                when["blocks"]["latch"] = True
        mc = r["when"].get("mobsCleared")
        if mc is True:
            when["mobsCleared"] = True
        elif mc:
            when["mobsCleared"] = {"within": [shift(c) for c in mc["within"]]}
        rules.append({"id": r["id"], "when": when, "then": [act(a) for a in r["then"]]})
    if any("mobsCleared" in r["when"] for r in rules) and not shows:
        raise Fail("a trigger waits for monsters but no trigger shows the chest; the chest mod refuses that")
    return {"format": 1, "template": template_id, "name": adv["meta"]["name"], "chest": chest,
            "start": [act(a) for a in adv.get("start", [])], "rules": rules}


def main(argv=None):
    global CARRIER_STATE
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--version", type=int, default=1)
    ap.add_argument("--weight", type=int, default=10)
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    ap.add_argument("--mce-cli", default=IW.MCE_CLI)
    a = ap.parse_args(argv)
    try:
        adv = load(a.file)
        global OFFSET, S
        OFFSET = max(35, adv["plate"]["depth"] + 19)
        S = OFFSET - 1
        if S + adv["plate"]["height"] > 63:
            raise Fail("the plate is too tall for its depth")
        g = geometry(adv)
        name = adv["meta"]["name"].strip()
        rarity = adv["meta"]["rarity"]
        slug = slugify(name)
        template_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"earthforge-adventure/{slug}/v{a.version}"))
        reg = MW.Registry(BLOCKS_JSON)
        frame = frame_blocks(reg, g)
        cells = content_cells(adv, g)
        check_blocks(cells)
        cx, cy, cz = adv["chest"]["pos"]
        chest = (cx, cy + S, cz)
        if cells.get(chest, AIR) != AIR:
            raise Fail("something is built in the chest's cell")
        cells.pop(chest, None)
        CARRIER_STATE = CARRIER[rarity]
        mobs = [(m["id"], m["pos"][0], m["pos"][1] + S, m["pos"][2]) for m in adv["mobs"]]
        if len(mobs) > 64:
            raise Fail("more than 64 mobs")
        defn = definition(adv, template_id, g)

        folder = os.path.join(a.out, slug)
        os.makedirs(folder, exist_ok=True)
        with tempfile.TemporaryDirectory() as work:
            pe = os.path.join(work, "frame.json")
            with open(pe, "w", encoding="utf-8") as fh:
                json.dump(project_earth_json(reg, frame, g, template_id), fh)
            converted = IW.json_to_zip(pe, work, a.mce_cli)
            zip_out = os.path.join(folder, f"{template_id}.zip")
            build_zip(converted, zip_out, cells, chest, mobs, template_id)

        back, ents = read_back(zip_out)
        problems = []
        for pos, state in cells.items():
            want = parse_state(state)
            got = back.get(pos)
            if got is None or got[0] != want[0] or any(got[1].get(k) != v for k, v in want[1].items()):
                problems.append(f"{pos}: wrote {state}, read {got}")
        carrier = back.get(chest)
        if carrier is None or carrier[0] != CARRIER_STATE[0] or carrier[1] != CARRIER_STATE[1]:
            problems.append(f"chest carrier at {chest} reads {carrier}")
        frame_java = {"minecraft:border_constraint": "fountain:border_constraint", "minecraft:blend_constraint": "fountain:blend_constraint",
                      "minecraft:invisible_constraint": "fountain:invisible_constraint", "minecraft:bedrock": "minecraft:bedrock"}
        for pos, (bname, _) in frame.items():
            got = back.get(pos)
            if got is None or got[0] != frame_java[bname]:
                problems.append(f"frame {pos}: expected {frame_java[bname]}, read {got}")
        if sorted(e[0] for e in ents) != sorted(m[0] for m in mobs):
            problems.append(f"entities read back {sorted(e[0] for e in ents)}, expected {sorted(m[0] for m in mobs)}")
        if problems:
            raise Fail("read-back mismatch:\n  " + "\n  ".join(problems[:20]))

        meta = json.loads(zipfile.ZipFile(zip_out).read("buildplate_metadata.json"))
        pool = rarity.lower()
        hostile = any(m[0] in HOSTILE for m in mobs) or any("summon" in x and x["summon"]["entity"] in HOSTILE for r in adv["rules"] for x in r["then"])
        write = lambda fn, obj: open(os.path.join(folder, fn), "w", encoding="utf-8").write(json.dumps(obj, indent=2) + "\n")
        write(f"{template_id}.json", defn)
        write("pool-entry.json", {"file": f"{pool}/{pool}-buildplates.json", "buildplates": [{"templateId": template_id, "weight": a.weight, "name": name}]})
        hx, hz = adv["plate"]["opening"]
        W, D = adv["plate"]["ring"]
        write("footprints-entry.json", {"footprints": {template_id: {"x": hx, "z": hz, "offset": {"x": 0, "z": 0}, "world": template_id, "name": name, "ring": {"x": W, "z": D}}}})
        write("chest-blocks-entry.json", {defn["chest"]["carrier"]: rarity})
        write("credits.json", {"template": template_id, "name": name, "author": adv["meta"]["author"].strip(), "license": adv["meta"].get("license") or None})
        write("hostile-entry.json", {"hostile": [template_id] if hostile else []})
        sha = hashlib.sha1(open(zip_out, "rb").read()).hexdigest()
        report = [
            f"# {name}", "",
            f"- Template id: `{template_id}` (version {a.version})",
            f"- Author: {adv['meta']['author'].strip()}, licence: {adv['meta'].get('license') or 'not given'} (credits.json)",
            f"- Rarity: {rarity}, pool `{pool}`, weight {a.weight}",
            f"- Plate: {W}x{D}, hole {hx}x{hz}, {adv['plate']['depth']} layers deep; metadata {json.dumps(meta)}",
            f"- Zip: `{template_id}.zip`, sha1 {sha}",
            f"- Cells written: {len(cells)}, frame cells checked: {len(frame)}, mobs: {len(mobs)} ({'hostile' if hostile else 'no hostile'})",
            f"- Chest: {defn['chest']}",
            f"- Triggers: {len(defn['rules'])}; the definition is `{template_id}.json` for config/adventure_chests/",
            "", "Every written cell, the chest carrier, the frame and the entities were read back from the zip and match.",
        ]
        open(os.path.join(folder, "report.md"), "w", encoding="utf-8").write("\n".join(report) + "\n")
        print(f"ok: {folder}")
        print("\n".join(report))
    except Fail as e:
        print(f"refused: {e}", file=sys.stderr)
        return 1
    return 0


CARRIER_STATE = None

if __name__ == "__main__":
    sys.exit(main())
