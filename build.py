"""GST collection MIS from official GSTN state-wise workbooks. Author: Chitrang."""

import json
from datetime import datetime
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

ROOT = Path(__file__).parent
RAW = ROOT / "data" / "raw"
PUBLIC = ROOT / "public"
PUBLIC.mkdir(exist_ok=True)

FILES = [
    ("2024-25", RAW / "statewise_GST_collection_2024-25.xlsx", True),
    ("2025-26", RAW / "statewise_GST_collection_2025-26.xlsx", False),
    ("2026-27", RAW / "statewise_GST_collection_2026-27.xlsx", False),
]
NAVY = "1B3A4B"
WHITE = "FFFFFF"
LINE = "D5DEE3"
thin = Border(
    left=Side(style="thin", color=LINE),
    right=Side(style="thin", color=LINE),
    top=Side(style="thin", color=LINE),
    bottom=Side(style="thin", color=LINE),
)


def parse_state_sheet(path, fiscal_year, has_cess):
    frame = pd.read_excel(path, sheet_name="Collections-Statewise", header=None)
    width = 5 if has_cess else 4
    months = []
    col = 2 + width
    while col < frame.shape[1] and isinstance(frame.iat[4, col], datetime):
        months.append((col, frame.iat[4, col].strftime("%Y-%m")))
        col += width
    rows = []
    for r in range(6, frame.shape[0]):
        state = frame.iat[r, 1]
        code = frame.iat[r, 0]
        if not isinstance(state, str) or not str(code).replace(".0", "").isdigit():
            continue
        for start, month in months:
            cgst = float(frame.iat[r, start] or 0)
            sgst = float(frame.iat[r, start + 1] or 0)
            igst = float(frame.iat[r, start + 2] or 0)
            if has_cess:
                cess = float(frame.iat[r, start + 3] or 0)
                total = float(frame.iat[r, start + 4] or 0)
            else:
                cess = None
                total = float(frame.iat[r, start + 3] or 0)
            rows.append({
                "fiscal_year": fiscal_year,
                "month": month,
                "state_code": int(code),
                "state": state.strip(),
                "cgst": round(cgst, 2),
                "sgst": round(sgst, 2),
                "igst": round(igst, 2),
                "cess": None if cess is None else round(cess, 2),
                "total": round(total, 2),
            })
    return rows


def header(ws, headers):
    for col, name in enumerate(headers, 1):
        cell = ws.cell(1, col, name)
        cell.font = Font(bold=True, color=WHITE, name="Calibri")
        cell.fill = PatternFill("solid", fgColor=NAVY)
        cell.alignment = Alignment(horizontal="center")
    ws.freeze_panes = "A2"


def main():
    rows = []
    for fiscal_year, path, has_cess in FILES:
        rows.extend(parse_state_sheet(path, fiscal_year, has_cess))
    long = pd.DataFrame(rows)
    states = (
        long[["state_code", "state"]]
        .drop_duplicates()
        .sort_values("state_code")
        .to_dict("records")
    )
    months_2526 = sorted(long.loc[long.fiscal_year == "2025-26", "month"].unique())
    months_2627 = sorted(long.loc[long.fiscal_year == "2026-27", "month"].unique())

    fy = (
        long.groupby("fiscal_year", as_index=False)["total"].sum()
        .rename(columns={"total": "domestic"})
    )
    monthly = (
        long.groupby(["fiscal_year", "month"], as_index=False)["total"].sum()
        .rename(columns={"total": "domestic"})
    )
    latest = months_2627[-1]
    prior = f"{int(latest[:4]) - 1}-{latest[5:]}"
    latest_total = float(monthly.loc[monthly.month == latest, "domestic"].sum())
    prior_total = float(monthly.loc[monthly.month == prior, "domestic"].sum())
    state_latest = (
        long.loc[long.month == latest]
        .groupby("state", as_index=False)["total"].sum()
        .sort_values("total", ascending=False)
    )
    up = long.loc[long.state == "Uttar Pradesh"]
    up_latest = float(up.loc[up.month == latest, "total"].sum())
    up_prior = float(up.loc[up.month == prior, "total"].sum())
    fy_2425 = float(fy.loc[fy.fiscal_year == "2024-25", "domestic"].sum())
    fy_2526 = float(fy.loc[fy.fiscal_year == "2025-26", "domestic"].sum())

    wb = Workbook()
    cover = wb.active
    cover.title = "Cover"
    cover["A1"] = "GST collection MIS"
    cover["A1"].font = Font(size=22, bold=True, color=NAVY, name="Calibri")
    cover["A3"] = "Author"
    cover["B3"] = "Chitrang"
    cover["A4"] = "Source"
    cover["B4"] = "GSTN, GST portal GST Statistics. State-wise domestic collection. Real published figures, Rs crore."
    cover["A5"] = "Files"
    cover["B5"] = "statewise_GST_collection_2024-25.xlsx, 2025-26.xlsx, 2026-27.xlsx. Data up to 31 Oct 2026."
    cover["A6"] = "Excel"
    cover["B6"] = "VLOOKUP returns the state name. HLOOKUP reads the month card. SUMIFS totals a state or a month."
    cover["A7"] = "Note"
    cover["B7"] = "A state's collection is tax paid by taxpayers registered there. It is not the same as consumption in that state. Figures are provisional. Cess is in the 2024-25 file and is left out of the later totals so the years stay comparable."
    for row in range(3, 8):
        cover.cell(row, 1).font = Font(bold=True, color=NAVY, name="Calibri")
    cover.column_dimensions["A"].width = 16
    cover.column_dimensions["B"].width = 120

    master = wb.create_sheet("States")
    header(master, ["State code", "State"])
    for i, row in enumerate(states, 2):
        master.cell(i, 1, row["state_code"])
        master.cell(i, 2, row["state"])
        master.cell(i, 1).font = Font(name="Calibri")
        master.cell(i, 2).font = Font(name="Calibri")
    last_state = len(states) + 1
    master.auto_filter.ref = f"A1:B{last_state}"
    master.column_dimensions["A"].width = 14
    master.column_dimensions["B"].width = 32

    reg = wb.create_sheet("Register")
    header(reg, ["Fiscal year", "Month", "State code", "State", "CGST", "SGST", "IGST", "Domestic total"])
    for i, row in enumerate(rows, 2):
        reg.cell(i, 1, row["fiscal_year"])
        reg.cell(i, 2, row["month"])
        reg.cell(i, 3, row["state_code"])
        reg.cell(i, 4, f"=VLOOKUP(C{i},States!$A$2:$B${last_state},2,FALSE)")
        reg.cell(i, 5, row["cgst"])
        reg.cell(i, 6, row["sgst"])
        reg.cell(i, 7, row["igst"])
        reg.cell(i, 8, row["total"])
        for col in range(1, 9):
            reg.cell(i, col).font = Font(name="Calibri")
            reg.cell(i, col).border = thin
        for col in range(5, 9):
            reg.cell(i, col).number_format = "#,##0.00"
    last = len(rows) + 1
    reg.auto_filter.ref = f"A1:H{last}"
    reg.add_table(Table(displayName="GstRegister", ref=f"A1:H{last}", tableStyleInfo=TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)))
    for col, width in enumerate([14, 12, 12, 32, 12, 12, 12, 16], 1):
        reg.column_dimensions[get_column_letter(col)].width = width

    card = wb.create_sheet("MonthCard")
    card["A1"] = "Month"
    card["A2"] = "Domestic total"
    card["A3"] = "Uttar Pradesh"
    for col, month in enumerate(months_2526 + months_2627, 2):
        letter = get_column_letter(col)
        card.cell(1, col, month).font = Font(bold=True, color=WHITE, name="Calibri")
        card.cell(1, col).fill = PatternFill("solid", fgColor=NAVY)
        card.cell(2, col, f'=SUMIF(Register!$B$2:$B$5000,{letter}$1,Register!$H$2:$H$5000)')
        card.cell(3, col, f'=SUMIFS(Register!$H$2:$H$5000,Register!$B$2:$B$5000,{letter}$1,Register!$D$2:$D$5000,"Uttar Pradesh")')
        card.cell(2, col).number_format = "#,##0.00"
        card.cell(3, col).number_format = "#,##0.00"
        card.column_dimensions[letter].width = 12
    card.column_dimensions["A"].width = 18
    card["A5"] = "HLOOKUP on the Dashboard reads this card. Amounts are Rs crore."
    card["A5"].font = Font(name="Calibri", italic=True, color="3D4A54")

    dash = wb.create_sheet("Dashboard", 1)
    dash["A1"] = "GST collection MIS"
    dash["A1"].font = Font(size=20, bold=True, color=NAVY, name="Calibri")
    dash["A3"] = "Month to read"
    dash["B3"] = latest
    dash["B3"].font = Font(name="Calibri", size=14, bold=True, color="9A3412")
    dash["A5"] = "Domestic collection"
    dash["B5"] = f"=HLOOKUP(B3,MonthCard!$B$1:${get_column_letter(1 + len(months_2526) + len(months_2627))}$3,2,FALSE)"
    dash["A6"] = "Uttar Pradesh"
    dash["B6"] = f"=HLOOKUP(B3,MonthCard!$B$1:${get_column_letter(1 + len(months_2526) + len(months_2627))}$3,3,FALSE)"
    dash["A8"] = "FY 2024-25 domestic"
    dash["B8"] = '=SUMIF(Register!A2:A5000,"2024-25",Register!H2:H5000)'
    dash["A9"] = "FY 2025-26 domestic"
    dash["B9"] = '=SUMIF(Register!A2:A5000,"2025-26",Register!H2:H5000)'
    dash["A10"] = "FY 2026-27 to date"
    dash["B10"] = '=SUMIF(Register!A2:A5000,"2026-27",Register!H2:H5000)'
    for row in (5, 6, 8, 9, 10):
        dash.cell(row, 1).font = Font(name="Calibri", size=12)
        dash.cell(row, 2).font = Font(name="Calibri", size=14, bold=True, color=NAVY)
        dash.cell(row, 2).number_format = "#,##0.00"
    dash["A12"] = "State"
    dash["B12"] = "Latest month"
    dash["A12"].font = Font(bold=True, color=WHITE, name="Calibri")
    dash["B12"].font = Font(bold=True, color=WHITE, name="Calibri")
    dash["A12"].fill = PatternFill("solid", fgColor=NAVY)
    dash["B12"].fill = PatternFill("solid", fgColor=NAVY)
    top_states = state_latest.head(10)
    for i, row in enumerate(top_states.itertuples(index=False), 13):
        dash.cell(i, 1, row.state).font = Font(name="Calibri")
        dash.cell(i, 2, f'=SUMIFS(Register!$H$2:$H$5000,Register!$D$2:$D$5000,A{i},Register!$B$2:$B$5000,Dashboard!$B$3)')
        dash.cell(i, 2).number_format = "#,##0.00"
        dash.cell(i, 2).font = Font(name="Calibri")
    chart = BarChart()
    chart.type = "bar"
    chart.title = "Largest states in the selected month"
    chart.style = 10
    chart.legend = None
    chart.add_data(Reference(dash, min_col=2, min_row=12, max_row=22), titles_from_data=True)
    chart.set_categories(Reference(dash, min_col=1, min_row=13, max_row=22))
    chart.width = 18
    chart.height = 8
    dash.add_chart(chart, "D12")
    dash.column_dimensions["A"].width = 28
    dash.column_dimensions["B"].width = 18
    dash.oddHeader.left.text = "Chitrang · GST collection MIS"
    wb.save(PUBLIC / "GST-Collection-MIS.xlsx")

    (ROOT / "sql").mkdir(exist_ok=True)
    (ROOT / "sql" / "gst.sql").write_text(
        """-- GST collection MIS. Author: Chitrang.
-- Source: GSTN state-wise domestic collection, Rs crore.
-- total is CGST + SGST + IGST collected from taxpayers registered in the state.

SELECT month, ROUND(SUM(total), 2) AS domestic_cr
FROM collections
GROUP BY month
ORDER BY month;

SELECT state, ROUND(SUM(total), 2) AS domestic_cr
FROM collections
WHERE month = '2026-10'
GROUP BY state
ORDER BY domestic_cr DESC;
""",
        encoding="utf-8",
    )
    long.to_csv(ROOT / "data" / "collections.csv", index=False)

    payload = {
        "author": "Chitrang",
        "source": "GSTN GST Statistics, state-wise domestic collection",
        "unit": "Rs crore",
        "asOf": "31 Oct 2026",
        "rows": len(long),
        "fy2425": round(fy_2425, 2),
        "fy2526": round(fy_2526, 2),
        "latestMonth": latest,
        "latestTotal": round(latest_total, 2),
        "priorMonth": prior,
        "priorTotal": round(prior_total, 2),
        "upLatest": round(up_latest, 2),
        "upPrior": round(up_prior, 2),
        "months": [
            {"month": row.month, "domestic": round(float(row.domestic), 2)}
            for row in monthly.itertuples(index=False)
        ],
        "states": [
            {"state": row.state, "total": round(float(row.total), 2)}
            for row in state_latest.itertuples(index=False)
        ],
        "fy": [
            {"fiscalYear": row.fiscal_year, "domestic": round(float(row.domestic), 2)}
            for row in fy.itertuples(index=False)
        ],
    }
    (PUBLIC / "mis.json").write_text(json.dumps(payload), encoding="utf-8")
    print(json.dumps({k: payload[k] for k in ["rows", "fy2425", "fy2526", "latestMonth", "latestTotal", "priorTotal", "upLatest", "upPrior"]}))
    print("top", payload["states"][:5])


if __name__ == "__main__":
    main()
