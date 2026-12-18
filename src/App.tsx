import { useEffect, useState } from "react"

type Month = { month: string; domestic: number }
type State = { state: string; total: number }
type Mis = {
  source: string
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
  states: State[]
}

const cr = (value: number) =>
  `Rs ${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })} crore`

const TABS = ["Overview", "Months", "States", "Definitions"] as const

export default function App() {
  const [mis, setMis] = useState<Mis | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview")
  const [month, setMonth] = useState("")

  useEffect(() => {
    fetch("/mis.json")
      .then((response) => response.json())
      .then((data: Mis) => {
        setMis(data)
        setMonth(data.latestMonth)
      })
  }, [])

  if (!mis) return <main className="app">Loading the GST file...</main>

  const picked = mis.months.find((row) => row.month === month) ?? mis.months[mis.months.length - 1]
  const maxMonth = Math.max(...mis.months.map((row) => row.domestic))
  const growth = (mis.latestTotal / mis.priorTotal - 1) * 100

  return (
    <main className="app">
      <div className="top">
        <div>
          <p className="eyebrow">GSTN · data up to {mis.asOf} · Chitrang</p>
          <h1>GST collection MIS</h1>
          <p className="lede">
            {mis.rows.toLocaleString("en-IN")} state-month rows from the official state-wise collection files.
            The workbook uses VLOOKUP for the state name and HLOOKUP for the month card. Amounts are domestic CGST, SGST, and IGST, in Rs crore.
          </p>
        </div>
        <a className="excel" href="/GST-Collection-MIS.xlsx">
          <strong>Download Excel</strong>
          <span>Register, month card, and dashboard</span>
        </a>
      </div>
      <nav>
        {TABS.map((name) => (
          <button key={name} className={name === tab ? "on" : ""} type="button" onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </nav>
      <section className="kpis">
        <article className="card"><span>FY 2024-25 domestic</span><strong>{cr(mis.fy2425)}</strong></article>
        <article className="card"><span>FY 2025-26 domestic</span><strong>{cr(mis.fy2526)}</strong></article>
        <article className="card"><span>{mis.latestMonth} domestic</span><strong>{cr(mis.latestTotal)}</strong></article>
        <article className="card"><span>Uttar Pradesh, {mis.latestMonth}</span><strong>{cr(mis.upLatest)}</strong></article>
      </section>

      {tab === "Overview" && (
        <section className="panel note">
          <h2>Month note</h2>
          <p>
            Domestic collection in {mis.latestMonth} is {cr(mis.latestTotal)}, against {cr(mis.priorTotal)} in {mis.priorMonth}
            ({growth.toFixed(1)}% higher). Uttar Pradesh is {cr(mis.upLatest)}, against {cr(mis.upPrior)} a year earlier.
            Maharashtra is the largest state in {mis.latestMonth}, at {cr(mis.states[0].total)}.
            These figures are where the taxpayer is registered. They are not a consumption map, and GSTN marks them provisional.
          </p>
        </section>
      )}

      {tab === "Months" && (
        <section className="panel">
          <div className="tools">
            <label htmlFor="month">Month</label>
            <select id="month" value={month} onChange={(event) => setMonth(event.target.value)}>
              {mis.months.map((row) => <option key={row.month}>{row.month}</option>)}
            </select>
          </div>
          <p><b>{picked.month}.</b> Domestic collection {cr(picked.domestic)}.</p>
          {mis.months.map((row) => (
            <div className="row" key={row.month}>
              <b>{row.month}</b>
              <div className="track"><i style={{ width: `${(row.domestic / maxMonth) * 100}%` }} /></div>
              <span>{cr(row.domestic)}</span>
            </div>
          ))}
        </section>
      )}

      {tab === "States" && (
        <section className="panel">
          <h2>States in {mis.latestMonth}</h2>
          <table>
            <thead><tr><th>State</th><th>Domestic collection</th></tr></thead>
            <tbody>
              {mis.states.map((row) => (
                <tr key={row.state}><td>{row.state}</td><td>{cr(row.total)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === "Definitions" && (
        <section className="panel">
          <h2>How the workbook counts</h2>
          <p>Source: {mis.source}. The files are statewise_GST_collection_2024-25, 2025-26, and 2026-27 from the GST portal.</p>
          <p>Domestic total is the GSTN TOTAL column: CGST + SGST + IGST. Cess is present in the 2024-25 file and is left out so the later years stay comparable.</p>
          <p>VLOOKUP returns the state name from the state code. HLOOKUP reads the month typed on the Dashboard.</p>
          <p>The same cut is in sql/gst.sql. Author: Chitrang.</p>
        </section>
      )}
    </main>
  )
}
