#!/usr/bin/env python3
"""Create the backend gist and write src/config.json.

Usage:
  python3 tools/setup_gist.py --from-pixies ../pixies/config.js   reuse the pixies token
  python3 tools/setup_gist.py                                     prompt for a token (or TJOORTJE_TOKEN)
  python3 tools/setup_gist.py --gist <id>                         reuse an existing gist

The token needs the `gist` scope. It is read without echo and never printed.
"""
import argparse
import getpass
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

API = os.environ.get("GITHUB_API", "https://api.github.com")
CONFIG = Path(__file__).resolve().parent.parent / "src" / "config.json"


def encode(token):
    return [ord(c) ^ ((i * 37 + 11) & 255) for i, c in enumerate(token)]


def decode(t):
    return "".join(chr(c ^ ((i * 37 + 11) & 255)) for i, c in enumerate(t))


def token_from_pixies(path):
    match = re.search(r"\{.*\}", Path(path).read_text(), re.S)
    if not match:
        sys.exit(f"No config object found in {path}.")
    return decode(json.loads(match.group())["t"])


def create_gist(token):
    body = {
        "description": "tjoortje.nl data",
        "public": False,
        "files": {"_meta.json": {"content": json.dumps({"v": 1})}},
    }
    req = urllib.request.Request(
        f"{API}/gists",
        data=json.dumps(body).encode(),
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "tjoortje-setup",
        },
    )
    try:
        with urllib.request.urlopen(req) as res:
            return json.load(res)["id"]
    except urllib.error.HTTPError as e:
        sys.exit(f"GitHub rejected the request ({e.code}). Check the token has the gist scope.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--from-pixies", metavar="CONFIG_JS")
    ap.add_argument("--gist", metavar="ID")
    args = ap.parse_args()

    if args.from_pixies:
        token = token_from_pixies(args.from_pixies)
    else:
        token = (os.environ.get("TJOORTJE_TOKEN") or getpass.getpass("GitHub token (gist scope): ")).strip()
    if not token:
        sys.exit("No token.")
    gist_id = args.gist or create_gist(token)
    CONFIG.write_text(json.dumps({"gistId": gist_id, "t": encode(token)}, separators=(",", ":")) + "\n")
    print(f"Wrote {CONFIG} (gist {gist_id}). Commit and push it.")


if __name__ == "__main__":
    main()
