"""Give a child_id to lessons (topics) created before lessons belonged to one child.

Usage: python migrate_topics_per_child.py <path/to/db.json>
Idempotent: topics that already have a child_id are left untouched, and a missing
file or a missing "topics" table is a no-op. A lesson without child_id is assigned
to the first child (lowest id) of its parent; if the parent has no child it is left as is.
"""
import json
import os
import sys


def migrate(path):
    if not os.path.isfile(path):
        print(f"migrate: {path} not found, nothing to do")
        return 0
    with open(path, encoding="utf-8") as f:
        data = json.load(f)

    first_child = {}
    for c in sorted(data.get("children", []), key=lambda c: c.get("id", 0)):
        first_child.setdefault(c.get("parent_id"), c["id"])

    changed = 0
    for t in data.get("topics", []):
        if t.get("child_id") is None and t.get("parent_id") in first_child:
            t["child_id"] = first_child[t["parent_id"]]
            changed += 1

    if changed:
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        os.replace(tmp, path)
    print(f"migrate: {changed} lesson(s) assigned to a child")
    return changed


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: migrate_topics_per_child.py <db.json>")
    migrate(sys.argv[1])