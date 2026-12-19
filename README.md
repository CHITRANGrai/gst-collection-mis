# GST collection MIS

Author: **Chitrang**

A monthly collection pack built from the official GSTN state-wise workbooks on the GST portal. The figures are real published collections, in Rs crore. Data runs through 31 October 2026.

A state's amount is tax paid by taxpayers registered in that state. It is not the same as consumption in that state. GSTN marks the figures provisional.

## Excel

- **Register** holds one row per state and month. VLOOKUP returns the state name from the state code.
- **MonthCard** is horizontal. SUMIF fills each month.
- **Dashboard** uses HLOOKUP to read the month typed in cell B3.

`sql/gst.sql` is the same cut. The live page reads `public/mis.json` and `public/detail.json`.

The published total follows the GSTN TOTAL column. In 2024-25 that column includes cess. From 2025-26 the workbook has no cess column.

## Source files

- `data/raw/statewise_GST_collection_2024-25.xlsx`
- `data/raw/statewise_GST_collection_2025-26.xlsx`
- `data/raw/statewise_GST_collection_2026-27.xlsx`

Download page: https://www.gst.gov.in/download/gststatistics

The 2024-25 TOTAL column includes cess. Later workbooks publish CGST, SGST, and IGST only.
