"""Fetch approved submissions from the Earthforge submission server and convert them locally.

    python -I tools/pull_approved.py [--api URL] [--out DIR]

The server address comes from --api or EARTHFORGE_API, the admin token from EARTHFORGE_ADMIN_TOKEN.
Each approved submission that is not yet pulled is written to <out>/<id>/adventure.json with the approved
rarity, converted by adventure_to_world.py into the same folder, and then marked as pulled on the server.
A converter refusal is reported and the submission stays unpulled. Deploys nothing.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
CONVERTER = os.path.join(HERE, "adventure_to_world.py")
ID = re.compile(r"^[0-9a-f]{16}$")


class Api:
    def __init__(self, base, token):
        self.base = base.rstrip("/")
        self.token = token

    def call(self, method, path, body=None):
        data = None if body is None else json.dumps(body).encode("utf-8")
        req = urllib.request.Request(self.base + path, data=data, method=method)
        req.add_header("Authorization", "Bearer " + self.token)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return json.loads(res.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            try:
                msg = json.loads(e.read().decode("utf-8")).get("error", "")
            except Exception:
                msg = ""
            raise SystemExit(f"{method} {path} failed: {e.code} {msg}".strip())
        except urllib.error.URLError as e:
            raise SystemExit(f"cannot reach {self.base}: {e.reason}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default=os.environ.get("EARTHFORGE_API", ""))
    ap.add_argument("--out", default=os.path.join(HERE, "out", "approved"))
    a = ap.parse_args()
    token = os.environ.get("EARTHFORGE_ADMIN_TOKEN", "")
    if not a.api:
        return print("Set EARTHFORGE_API or pass --api.", file=sys.stderr) or 2
    if not token:
        return print("Set EARTHFORGE_ADMIN_TOKEN.", file=sys.stderr) or 2
    api = Api(a.api, token)
    items = [i for i in api.call("GET", "/api/admin/submissions?status=approved")["items"] if not i.get("pulledAt") and ID.match(i.get("id", ""))]
    if not items:
        print("Nothing new to pull.")
        return 0
    failed = 0
    for item in items:
        sid = item["id"]
        got = api.call("GET", f"/api/admin/submissions/{sid}")
        adv = got["adventure"]
        meta = got["meta"]
        adv["meta"]["rarity"] = meta["rarity"]
        folder = os.path.join(a.out, sid)
        os.makedirs(folder, exist_ok=True)
        file = os.path.join(folder, "adventure.json")
        with open(file, "w", encoding="utf-8") as fh:
            json.dump(adv, fh)
        cmd = [sys.executable, "-I", CONVERTER, file, "--version", str(meta.get("version") or 1), "--out", folder]
        run = subprocess.run(cmd, capture_output=True, text=True)
        label = f"{meta['name']} by {meta['author']} ({meta['rarity']}, {sid})"
        if run.returncode != 0:
            failed += 1
            print(f"refused: {label}\n  {(run.stderr or run.stdout).strip()}", file=sys.stderr)
            continue
        api.call("POST", f"/api/admin/submissions/{sid}/pulled", {})
        print(f"pulled: {label} -> {folder}")
    print(f"{len(items) - failed} pulled, {failed} refused.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
