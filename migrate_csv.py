"""Build db.json from CSV exports (one file per table, named <table>.csv).

Usage:  python migrate_csv.py ./csv_export            # reads csv_export/parents.csv, children.csv, ...
Stop json-server before running this, then start it again.
"""
import csv, json, re, sys
from pathlib import Path

TABLES = ["parents", "children", "topics", "sessions", "messages", "attempts", "events", "progress"]
INT_COLS = {"id", "age", "level", "difficulty"}          # plus anything ending in _id, except doll_id
BOOL_COLS = {"active", "is_correct"}
TS = re.compile(r"^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}(?:\.\d+)?)([+-]\d{2})(?::?(\d{2}))?$")


def convert(col, v):
    if v == "" or v.upper() == "NULL":
        return None
    if col in BOOL_COLS:
        return v.strip().lower() in ("t", "true", "1")
    if col in INT_COLS or (col.endswith("_id") and col != "doll_id"):
        return int(v)
    m = TS.match(v)
    if m:                                                  # "2026-11-27 20:44:42.11+00" -> ISO 8601
        return f"{m[1]}T{m[2]}{m[3]}:{m[4] or '00'}"
    return v


def main(folder):
    db = {}
    for t in TABLES:
        path = Path(folder) / f"{t}.csv"
        if not path.exists():
            print(f"  {t}: no CSV, left empty")
            db[t] = []
            continue
        with open(path, newline="", encoding="utf-8-sig") as f:
            rows = [{c: convert(c, v) for c, v in r.items()} for r in csv.DictReader(f)]
        if t == "parents":
            for r in rows:
                r["email"] = r["email"].strip().lower()
        if t == "progress":                                # composite key in SQL: json-server needs an id
            for i, r in enumerate(rows, 1):
                r["id"] = i
        db[t] = rows
        print(f"  {t}: {len(rows)} rows")
    Path("db.json").write_text(json.dumps(db, indent=2, ensure_ascii=False), encoding="utf-8")
    print("db.json written")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")