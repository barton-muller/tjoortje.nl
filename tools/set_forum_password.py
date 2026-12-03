#!/usr/bin/env python3
"""Set the forum password check in src/config.json.

Usage: python3 tools/set_forum_password.py

The guests' shared secret is read with a hidden prompt (or FORUM_SECRET) and never stored. Only a hash
of the derived key goes into config.json (`forumCheck`), so the page can reject typos. Same
derivation as src/crypto.ts: PBKDF2-SHA256, 250000 rounds, fixed salt, 32 bytes. Changing the secret
later makes all existing forum messages unreadable.
"""
import getpass
import hashlib
import json
import os
import sys
from pathlib import Path

CONFIG = Path(__file__).resolve().parent.parent / "src" / "config.json"
SALT = b"tjoortje-plannen-v1"
ITERATIONS = 250_000


def check_value(secret):
    bits = hashlib.pbkdf2_hmac("sha256", secret.strip().encode(), SALT, ITERATIONS, 32)
    return hashlib.sha256(bits).hexdigest()


def main():
    secret = os.environ.get("FORUM_SECRET") or getpass.getpass("Forum secret: ")
    if len(secret.strip()) < 6:
        sys.exit("Use at least 6 characters.")
    cfg = json.loads(CONFIG.read_text()) if CONFIG.exists() else {}
    cfg["forumCheck"] = check_value(secret)
    CONFIG.write_text(json.dumps(cfg, separators=(",", ":")) + "\n")
    print(f"Updated {CONFIG}. Commit and push it, and give the secret to the guests (not the couple).")


if __name__ == "__main__":
    main()
