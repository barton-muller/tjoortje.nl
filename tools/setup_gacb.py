#!/usr/bin/env python3
"""Write src/config.json with a git-as-backend-central (gacb) share for the data repo.

The real fine-grained token never ends up in the repo: it is handed to gacb once (over HTTPS)
to hold encrypted, and the site ships only a share id + secret that gacb can use to act within
the granted permission (default: rw) on that one repo.

Usage:
  python3 tools/setup_gacb.py [--repo https://github.com/barton-muller/tjoortje-storage.git]
                               [--endpoint https://git-as-backend-central.barton-fna.workers.dev]
                               [--permission rw]

Needs a fine-grained token limited to that one repo with "Contents: Read and write".
Read from TJOORTJE_TOKEN or a hidden prompt; never printed.
"""
import argparse
import getpass
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

CONFIG = Path(__file__).resolve().parent.parent / "src" / "config.json"
DEFAULT_REPO = "https://github.com/barton-muller/tjoortje-storage.git"
DEFAULT_ENDPOINT = "https://git-as-backend-central.barton-fna.workers.dev"


def create_share(endpoint, repo_url, token, permission):
    req = urllib.request.Request(
        f"{endpoint}/shares",
        method="POST",
        data=json.dumps({
            "repoUrl": repo_url,
            "hostToken": token,
            "permission": permission,
            "ownerId": "tjoortje-storage-owner",
            "mode": "open",
        }).encode(),
        headers={"Content-Type": "application/json", "User-Agent": "tjoortje-setup", "Origin": "https://tjoortje.nl"},
    )
    try:
        with urllib.request.urlopen(req) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        sys.exit(f"gacb rejected the request ({e.code}): {detail}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", default=DEFAULT_REPO, metavar="URL")
    ap.add_argument("--endpoint", default=DEFAULT_ENDPOINT, metavar="URL")
    ap.add_argument("--permission", default="rw")
    args = ap.parse_args()
    token = (os.environ.get("TJOORTJE_TOKEN") or getpass.getpass("Fine-grained token: ")).strip()
    if not token:
        sys.exit("No token.")
    share = create_share(args.endpoint, args.repo, token, args.permission)
    old = json.loads(CONFIG.read_text()) if CONFIG.exists() else {}
    old.pop("repo", None)
    old.pop("t", None)
    old["gacb"] = {"endpoint": args.endpoint, "shareId": share["shareId"], "secret": share["secret"]}
    CONFIG.write_text(json.dumps(old, separators=(",", ":")) + "\n")
    print(f"Wrote {CONFIG}. Commit and push it.")
    print("The share secret above is now inside config.json (public, by design, like the old token) —")
    print("it only lets gacb act within the granted permission on this one repo, not read the real PAT.")


if __name__ == "__main__":
    main()
