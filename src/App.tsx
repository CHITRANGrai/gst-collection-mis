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

const cr = (value: number) =>
  `Rs ${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })} cr`

const TABS = ["Overview", "Months", "States", "Definitions"] as const

export default function App() {
  const [mis, setMis] = useState<Mis | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview")
  const [month, setMonth] = useState("")
  const [query, setQuery] = useState("")
  const [top, setTop] = useState(12)

  useEffect(() => {
    fetch("/mis.json")
      .then((response) => response.json())
      .then((data: Mis) => {
        setMis(data)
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
    const fiscal = (startYear: number, mon: string) => {
      const year = mon >= "04" ? startYear : startYear + 1
      return byYear[String(year)]?.[mon]
    }
    return ["04", "05", "06", "07", "08", "09", "10", "11", "12", "01", "02", "03"].map((mon) => ({
      month: mon,
      "2024-25": fiscal(2024, mon),
      "2025-26": fiscal(2025, mon),
      "2026-27": fiscal(2026, mon),
    }))
  }, [mis])

  if (!mis) return <main className="app">Loading the GST file...</main>

  const picked = mis.months.find((row) => row.month === month) ?? mis.months[mis.months.length - 1]
  const priorSame = mis.months.find((row) => row.month === `${Number(picked.month.slice(0, 4)) - 1}-${picked.month.slice(5)}`)
  const growth = priorSame ? (picked.domestic / priorSame.domestic - 1) * 100 : null
  const states = mis.states.filter((row) => row.state.toLowerCase().includes(query.toLowerCase())).slice(0, top)
  const upGrowth = (mis.upLatest / mis.upPrior - 1) * 100

  return (
    <main className="app">
      <div className="top">
        <div>
          <p className="eyebrow">GSTN · through {mis.asOf} · Chitrang</p>
          <h1>GST collection MIS</h1>
          <p className="lede">
            {mis.rows.toLocaleString("en-IN")} official state-month rows. Click a month. Compare the same calendar month across years. Amounts are domestic CGST, SGST, and IGST, in Rs crore.
          </p>
        </div>
        <a className="excel" href="/GST-Collection-MIS.xlsx">
          <strong>Download Excel</strong>
          <span>VLOOKUP state, HLOOKUP month</span>
        </a>
      </div>
      <nav>
        {TABS.map((name) => (
          <button key={name} className={name === tab ? "on" : ""} type="button" onClick={() => setTab(name)}>{name}</button>
        ))}
      </nav>
      <section className="kpis">
        <article className="card"><span>FY 2024-25</span><strong>{cr(mis.fy2425)}</strong><em>Full year, domestic</em></article>
        <article className="card"><span>FY 2025-26</span><strong>{cr(mis.fy2526)}</strong><em>{((mis.fy2526 / mis.fy2425 - 1) * 100).toFixed(1)}% vs prior year</em></article>
        <article className="card"><span>{picked.month}</span><strong>{cr(picked.domestic)}</strong><em>{growth === null ? "No prior year" : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}% vs last year`}</em></article>
        <article className="card"><span>Uttar Pradesh, {mis.latestMonth}</span><strong>{cr(mis.upLatest)}</strong><em>{upGrowth > 0 ? "+" : ""}{upGrowth.toFixed(1)}% vs {mis.priorMonth}</em></article>
      </section>

      {(tab === "Overview" || tab === "Months") && (
        <div className="grid">
          <section className="panel">
            <h2>Monthly domestic collection</h2>
            <p className="quiet">Click a month. FY 2026-27 runs only through October.</p>
            <div className="months">
              {mis.months.map((row) => (
                <button key={row.month} type="button" className={row.month === picked.month ? "on" : ""} onClick={() => setMonth(row.month)}>{row.month}</button>
              ))}
            </div>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mis.months} onClick={(state) => state?.activeLabel && setMonth(String(state.activeLabel))}>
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
        <section className="panel" style={{ marginTop: 14 }}>
          <h2>States in {mis.latestMonth}</h2>
          <div className="tools">
            <input value={query} placeholder="Search state" onChange={(event) => setQuery(event.target.value)} />
            <select value={top} onChange={(event) => setTop(Number(event.target.value))}>
              <option value={8}>Top 8</option>
              <option value={12}>Top 12</option>
              <option value={40}>All published</option>
            </select>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={states} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid stroke="#234255" horizontal={false} />
                <XAxis type="number" stroke="#8aa0ad" />
                <YAxis type="category" dataKey="state" stroke="#8aa0ad" width={168} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => cr(Number(value))} />
                <Bar dataKey="total" fill="#e8b86d" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table>
            <thead><tr><th>State</th><th>Domestic collection</th><th>Share of month</th></tr></thead>
            <tbody>
              {states.map((row) => (
                <tr key={row.state} className={row.state === "Uttar Pradesh" ? "on" : ""}>
                  <td>{row.state}</td>
                  <td>{cr(row.total)}</td>
                  <td>{((row.total / mis.latestTotal) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="quiet">A state's collection is tax paid by taxpayers registered there. It is not consumption in that state. GSTN marks the figures provisional.</p>
        </section>
      )}

      {tab === "Definitions" && (
        <section className="panel" style={{ marginTop: 14 }}>
          <h2>How the workbook counts</h2>
          <p>Source: GSTN GST Statistics, state-wise domestic collection, through {mis.asOf}.</p>
          <p>Domestic total is CGST + SGST + IGST. Cess is in the 2024-25 file and is left out so later years stay comparable.</p>
          <p>VLOOKUP returns the state name. HLOOKUP reads the month. Author: Chitrang.</p>
        </section>
      )}
    </main>
  )
}
