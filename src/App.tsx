import { useEffect, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

type Month = { month: string; domestic: number }
type StateRow = { state: string; total: number }
type Mis = {
  asOf: string
  rows: number
  fy2425: number
  fy2526: number
  latestMonth: string
  latestTotal: number
  priorMonth: string
  priorTotal: number
  upLatest: number
  upPrior: number
  months: Month[]
  states: StateRow[]
  fy: { fiscalYear: string; domestic: number }[]
}
type StateMonth = { month: string; state: string; cgst: number; sgst: number; igst: number; cess: number | null; domestic: number }
type Detail = { stateMonths: StateMonth[] }

const cr = (value: number) => `Rs ${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })} cr`
const TABS = ["Overview", "Months", "States", "Tax mix", "Definitions"] as const

function download(name: string, rows: string[][]) {
  const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export default function App() {
  const [mis, setMis] = useState<Mis | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview")
  const [month, setMonth] = useState("")
  const [state, setState] = useState("Uttar Pradesh")
  const [query, setQuery] = useState("")
  const [top, setTop] = useState(12)
  const [sort, setSort] = useState<"total" | "share" | "name">("total")

  useEffect(() => {
    Promise.all([fetch("/mis.json").then((r) => r.json()), fetch("/detail.json").then((r) => r.json())]).then(([data, extra]: [Mis, Detail]) => {
      setMis(data)
      setDetail(extra)
      setMonth(data.latestMonth)
    })
  }, [])

  const compare = useMemo(() => {
    if (!mis) return []
    const byYear: Record<string, Record<string, number>> = {}
    for (const row of mis.months) {
      const [year, mon] = row.month.split("-")
      byYear[year] ??= {}
      byYear[year][mon] = row.domestic
    }
    const fiscal = (startYear: number, mon: string) => byYear[String(mon >= "04" ? startYear : startYear + 1)]?.[mon]
    return ["04", "05", "06", "07", "08", "09", "10", "11", "12", "01", "02", "03"].map((mon) => ({
      month: mon,
      "2024-25": fiscal(2024, mon),
      "2025-26": fiscal(2025, mon),
      "2026-27": fiscal(2026, mon),
    }))
  }, [mis])

  if (!mis || !detail) return <main className="app">Loading the GST file...</main>

  const picked = mis.months.find((row) => row.month === month) ?? mis.months[mis.months.length - 1]
  const pickedIndex = mis.months.findIndex((row) => row.month === picked.month)
  const previous = pickedIndex > 0 ? mis.months[pickedIndex - 1] : null
  const priorSame = mis.months.find((row) => row.month === `${Number(picked.month.slice(0, 4)) - 1}-${picked.month.slice(5)}`)
  const growth = priorSame ? (picked.domestic / priorSame.domestic - 1) * 100 : null
  const mom = previous ? (picked.domestic / previous.domestic - 1) * 100 : null
  const monthRows = detail.stateMonths.filter((row) => row.month === picked.month)
  const monthTotal = monthRows.reduce((sum, row) => sum + row.domestic, 0)
  const ranked = [...monthRows].sort((a, b) => b.domestic - a.domestic)
  const states = ranked
    .filter((row) => row.state.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === "name" ? a.state.localeCompare(b.state) : b.domestic - a.domestic)
    .slice(0, top)
  const selected = detail.stateMonths.filter((row) => row.state === state).sort((a, b) => a.month.localeCompare(b.month))
  const selectedMonth = selected.find((row) => row.month === picked.month)
  const selectedRank = ranked.findIndex((row) => row.state === state) + 1
  const top5 = ranked.slice(0, 5).reduce((sum, row) => sum + row.domestic, 0)
  const mix = monthRows.reduce((sum, row) => ({
    cgst: sum.cgst + row.cgst,
    sgst: sum.sgst + row.sgst,
    igst: sum.igst + row.igst,
    cess: sum.cess + (row.cess ?? 0),
  }), { cgst: 0, sgst: 0, igst: 0, cess: 0 })
  const mixRows = [
    { name: "CGST", value: mix.cgst },
    { name: "SGST", value: mix.sgst },
    { name: "IGST", value: mix.igst },
    ...(mix.cess > 0 ? [{ name: "CESS", value: mix.cess }] : []),
  ]
  const upGrowth = (mis.upLatest / mis.upPrior - 1) * 100
  const fyToDate = mis.fy.find((row) => row.fiscalYear === "2026-27")?.domestic ?? 0
  const peak = [...mis.months].sort((a, b) => b.domestic - a.domestic)[0]

  return (
    <main className="app">
      <div className="top">
        <div>
          <p className="eyebrow">GSTN · through {mis.asOf} · Chitrang</p>
          <h1>GST collection MIS</h1>
          <p className="lede">{mis.rows.toLocaleString("en-IN")} official state-month rows. Pick a month and a state. The state chart follows the month you select.</p>
        </div>
        <div className="actions">
          <a className="excel" href="/GST-Collection-MIS.xlsx"><strong>Download Excel</strong><span>VLOOKUP state, HLOOKUP month</span></a>
          <button className="ghost" type="button" onClick={() => window.print()}>Print this view</button>
        </div>
      </div>
      <nav>
        {TABS.map((name) => <button key={name} className={name === tab ? "on" : ""} type="button" onClick={() => setTab(name)}>{name}</button>)}
      </nav>
      <section className="kpis">
        <article className="card"><span>FY 2024-25</span><strong>{cr(mis.fy2425)}</strong><em>GSTN total, includes cess</em></article>
        <article className="card"><span>FY 2025-26</span><strong>{cr(mis.fy2526)}</strong><em>{((mis.fy2526 / mis.fy2425 - 1) * 100).toFixed(1)}% vs prior year</em></article>
        <article className="card"><span>FY 2026-27 to date</span><strong>{cr(fyToDate)}</strong><em>Through {mis.asOf}</em></article>
        <article className="card"><span>{picked.month}</span><strong>{cr(picked.domestic)}</strong><em>{growth === null ? "No prior year" : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}% vs last year`}</em></article>
        <article className="card"><span>Month on month</span><strong>{mom === null ? "—" : `${mom > 0 ? "+" : ""}${mom.toFixed(1)}%`}</strong><em>{previous ? `vs ${previous.month}` : "First month"}</em></article>
        <article className="card"><span>Uttar Pradesh, {mis.latestMonth}</span><strong>{cr(mis.upLatest)}</strong><em>{upGrowth > 0 ? "+" : ""}{upGrowth.toFixed(1)}% vs {mis.priorMonth}</em></article>
      </section>
      <section className="insights">
        <article><b>Peak month</b>{peak.month} at {cr(peak.domestic)}.</article>
        <article><b>Top 5 states, {picked.month}</b>{((top5 / monthTotal) * 100).toFixed(1)}% of that month.</article>
        <article><b>{state}</b>{selectedMonth ? `${cr(selectedMonth.domestic)}, rank ${selectedRank} in ${picked.month}.` : "No row for this month."}</article>
      </section>

      {(tab === "Overview" || tab === "Months") && (
        <div className="grid">
          <section className="panel">
            <h2>Monthly collection</h2>
            <p className="quiet">Click a month. FY 2026-27 runs only through October.</p>
            <div className="months">
              {mis.months.map((row) => <button key={row.month} type="button" className={row.month === picked.month ? "on" : ""} onClick={() => setMonth(row.month)}>{row.month}</button>)}
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mis.months} onClick={(chart) => chart?.activeLabel && setMonth(String(chart.activeLabel))}>
                  <CartesianGrid stroke="#234255" vertical={false} />
                  <XAxis dataKey="month" stroke="#8aa0ad" tick={{ fontSize: 11 }} interval={2} />
                  <YAxis stroke="#8aa0ad" tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                  <Tooltip formatter={(value) => cr(Number(value))} />
                  <Line type="monotone" dataKey="domestic" stroke="#3ecfb2" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="panel">
            <h2>Same month, three years</h2>
            <p className="quiet">April to March. 2026-27 is filled only where GSTN has published a month.</p>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={compare}>
                  <CartesianGrid stroke="#234255" vertical={false} />
                  <XAxis dataKey="month" stroke="#8aa0ad" />
                  <YAxis stroke="#8aa0ad" tickFormatter={(value) => `${Math.round(Number(value) / 1000)}k`} />
                  <Tooltip formatter={(value) => cr(Number(value))} />
                  <Legend />
                  <Bar dataKey="2024-25" fill="#8aa0ad" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="2025-26" fill="#e8b86d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="2026-27" fill="#3ecfb2" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {(tab === "Overview" || tab === "States") && (
        <div className="grid">
          <section className="panel">
            <h2>States in {picked.month}</h2>
            <div className="tools">
              <input value={query} placeholder="Search state" onChange={(event) => setQuery(event.target.value)} />
              <select value={top} onChange={(event) => setTop(Number(event.target.value))}>
                <option value={8}>Top 8</option>
                <option value={12}>Top 12</option>
                <option value={40}>All published</option>
              </select>
              <button type="button" className={sort === "name" ? "on" : ""} onClick={() => setSort(sort === "name" ? "total" : "name")}>{sort === "name" ? "Sort by name" : "Sort by collection"}</button>
              <button type="button" onClick={() => download("gst-states.csv", [["state", "domestic"], ...states.map((row) => [row.state, String(row.domestic)])])}>Export CSV</button>
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={states} layout="vertical" margin={{ left: 8 }} onClick={(chart) => chart?.activeLabel && setState(String(chart.activeLabel))}>
                  <CartesianGrid stroke="#234255" horizontal={false} />
                  <XAxis type="number" stroke="#8aa0ad" />
                  <YAxis type="category" dataKey="state" stroke="#8aa0ad" width={168} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => cr(Number(value))} />
                  <Bar dataKey="domestic" fill="#e8b86d" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {states.length === 0 && <p className="quiet">No state matches that search.</p>}
            <table>
              <thead><tr><th>State</th><th>Collection</th><th>Share of month</th></tr></thead>
              <tbody>
                {states.map((row) => (
                  <tr key={row.state} className={row.state === state ? "on" : ""} onClick={() => setState(row.state)}>
                    <td>{row.state}</td>
                    <td>{cr(row.domestic)}</td>
                    <td>{((row.domestic / monthTotal) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="quiet">A state's collection is tax paid by taxpayers registered there. It is not consumption in that state. GSTN marks the figures provisional.</p>
          </section>
          <section className="panel">
            <h2>{state}</h2>
            <p className="quiet">Monthly series from the same GSTN state rows.</p>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={selected}>
                  <CartesianGrid stroke="#234255" vertical={false} />
                  <XAxis dataKey="month" stroke="#8aa0ad" tick={{ fontSize: 10 }} interval={3} />
                  <YAxis stroke="#8aa0ad" />
                  <Tooltip formatter={(value) => cr(Number(value))} />
                  <Line type="monotone" dataKey="domestic" stroke="#3ecfb2" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {selectedMonth && (
              <div className="stats">
                <div><span>{picked.month}</span>{cr(selectedMonth.domestic)}</div>
                <div><span>Share</span>{((selectedMonth.domestic / monthTotal) * 100).toFixed(1)}%</div>
                <div><span>CGST</span>{cr(selectedMonth.cgst)}</div>
                <div><span>SGST</span>{cr(selectedMonth.sgst)}</div>
                <div><span>IGST</span>{cr(selectedMonth.igst)}</div>
                <div><span>Cess</span>{selectedMonth.cess === null ? "Not in this file" : cr(selectedMonth.cess)}</div>
              </div>
            )}
          </section>
        </div>
      )}

      {(tab === "Overview" || tab === "Tax mix") && (
        <section className="panel">
          <h2>Tax mix in {picked.month}</h2>
          <p className="quiet">Sum of the state rows. Cess appears only in the 2024-25 workbook. The headline total follows the GSTN TOTAL column.</p>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mixRows}>
                <CartesianGrid stroke="#234255" vertical={false} />
                <XAxis dataKey="name" stroke="#8aa0ad" />
                <YAxis stroke="#8aa0ad" />
                <Tooltip formatter={(value) => cr(Number(value))} />
                <Bar dataKey="value" fill="#3ecfb2" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {tab === "Definitions" && (
        <section className="panel">
          <h2>How the workbook counts</h2>
          <p>Source: GSTN GST Statistics, state-wise domestic collection, through {mis.asOf}.</p>
          <p>The published total is the GSTN TOTAL column. In 2024-25 that column is CGST + SGST + IGST + cess. From 2025-26 the workbook has no cess column, so the total is CGST + SGST + IGST.</p>
          <p>VLOOKUP returns the state name. HLOOKUP reads the month. Author: Chitrang.</p>
        </section>
      )}
      <footer>GSTN GST Statistics, provisional state-wise collection. Dashboard by Chitrang.</footer>
    </main>
  )
}
