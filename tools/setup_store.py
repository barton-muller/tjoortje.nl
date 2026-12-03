#!/usr/bin/env python3
"""Write src/config.json for the data repo.

Usage:
  python3 tools/setup_store.py --repo barton-muller/tjoortje-data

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

API = os.environ.get("GITHUB_API", "https://api.github.com")
CONFIG = Path(__file__).resolve().parent.parent / "src" / "config.json"


def encode(token):
    return [ord(c) ^ ((i * 37 + 11) & 255) for i, c in enumerate(token)]


def check_repo(repo, token):
    req = urllib.request.Request(
        f"{API}/repos/{repo}",
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json", "User-Agent": "tjoortje-setup"},
    )
    try:
        with urllib.request.urlopen(req) as res:
            info = json.load(res)
    except urllib.error.HTTPError as e:
        sys.exit(f"GitHub rejected the request ({e.code}). Does the token cover {repo}?")
    if info.get("permissions", {}).get("push") is False:
        sys.exit("The token cannot push to this repo: give it Contents: Read and write.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", required=True, metavar="OWNER/NAME")
    args = ap.parse_args()
    token = (os.environ.get("TJOORTJE_TOKEN") or getpass.getpass("Fine-grained token: ")).strip()
    if not token:
        sys.exit("No token.")
    check_repo(args.repo, token)
    CONFIG.write_text(json.dumps({"repo": args.repo, "t": encode(token)}, separators=(",", ":")) + "\n")
    print(f"Wrote {CONFIG}. Commit and push it.")


if __name__ == "__main__":
    main()
