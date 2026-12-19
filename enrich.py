"""State-month dashboard cuts from the GSTN collections file. Author: Chitrang."""

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).parent
frame = pd.read_csv(ROOT / "data" / "collections.csv")
mis = json.loads((ROOT / "public" / "mis.json").read_text(encoding="utf-8"))

if len(frame) != mis["rows"]:
    raise SystemExit("Row count does not match mis.json")

month_totals = frame.groupby("month")["total"].sum().round(2)
for row in mis["months"]:
    if round(float(month_totals[row["month"]]), 2) != round(row["domestic"], 2):
        raise SystemExit(f"Month {row['month']} does not match mis.json")

latest = frame[frame["month"] == mis["latestMonth"]]
published = {row["state"]: round(row["total"], 2) for row in mis["states"]}
for row in latest.itertuples(index=False):
    if round(float(row.total), 2) != published.get(row.state):
        raise SystemExit(f"{row.state} does not match the latest-month state total")

payload = {
    "author": "Chitrang",
    "note": "domestic follows the GSTN TOTAL column. In 2024-25 that column includes cess.",
    "stateMonths": [
        {
            "month": row.month,
            "state": row.state,
            "cgst": round(float(row.cgst), 2),
            "sgst": round(float(row.sgst), 2),
            "igst": round(float(row.igst), 2),
            "cess": None if pd.isna(row.cess) else round(float(row.cess), 2),
            "domestic": round(float(row.total), 2),
        }
        for row in frame.itertuples(index=False)
    ],
}
(ROOT / "public" / "detail.json").write_text(json.dumps(payload), encoding="utf-8")
print(len(payload["stateMonths"]), round(float(latest["total"].sum()), 2))
