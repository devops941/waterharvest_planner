# 💧 WaterHarvest Planner

A full-stack **Rooftop Rainwater Harvesting** decision-support tool: estimate harvesting potential
from real daily rainfall data, run day-by-day tank water-balance simulations, compare tank-sizing
scenarios, and export professional **PDF / CSV** reports.

> Built for planners, students, and households to answer: *"For my roof and my rainfall, how big a
> tank do I need, and how much of my daily water demand can it actually meet?"*

---

## 📑 Table of Contents

1. [Features](#-features)
2. [Architecture](#-architecture)
3. [Tech Stack](#-tech-stack)
4. [Project Structure](#-project-structure)
5. [Prerequisites](#-prerequisites)
6. [Getting Started](#-getting-started)
7. [Environment Configuration](#-environment-configuration)
8. [Rainfall Dataset Format](#-rainfall-dataset-format)
9. [Application Pages](#-application-pages)
10. [API Reference](#-api-reference)
11. [The Water-Balance Simulation](#-the-water-balance-simulation)
12. [Data Model (ER)](#-data-model-er)
13. [Testing & Verification](#-testing--verification)
14. [npm Scripts](#-npm-scripts)
15. [Troubleshooting](#-troubleshooting)

---

## ✨ Features

- **📤 CSV import with live validation** — drag-and-drop daily rainfall CSVs. A preview step flags
  missing dates, duplicate rows, negative values, and malformed fields *before* anything is saved.
  Or one-click **seed** all CSVs from the server's `data/` folder.
- **🏠 Site & roof profiles** — save building name, district, roof dimensions/area, material, collection
  efficiency, and initial storage. Profiles auto-prefill the Calculator, Simulator, Scenarios & Reports.
- **🧮 Harvesting potential calculator** — transparent total / monthly / daily collection volumes,
  efficiency losses, and "at 100% efficiency" figures, with roof-material presets.
- **🪣 Daily tank water-balance simulator** — per-day inflow, overflow, supplied demand, unmet demand,
  and final storage across your whole dataset. Export to CSV; optionally save the scenario.
- **📊 Scenario comparison** — compare multiple tank capacities side-by-side with a **recommended
  capacity**, plus a multi-parameter builder where each scenario varies all five inputs.
- **📄 PDF & CSV report generation** — multi-section downloadable reports (rainfall summary, harvest
  summary, simulation, capacity comparison, assumptions). Generation history logged to MongoDB.
- **📈 Analytics dashboard** — runs all calculations automatically on dataset selection: 8 KPI cards
  + 5 interactive charts.
- **⚙️ Settings & health** — backend API + MongoDB Atlas status checks and CSV-format reference.

---

## 🏗 Architecture

Two standalone applications that communicate over a REST API:

```
┌───────────────────────────┐        HTTP / JSON         ┌───────────────────────────┐
│        frontend/          │  ───────────────────────▶  │         backend/          │
│  Next.js (App Router)     │   NEXT_PUBLIC_API_URL      │  Express + TypeScript     │
│  React 19 · Tailwind 4    │  ◀───────────────────────  │  REST API  (:5000/api)    │
│  Recharts · shadcn/ui     │                            │                           │
│  http://localhost:3000    │                            │  Mongoose ──▶ MongoDB     │
└───────────────────────────┘                            │             Atlas (cloud) │
                                                          └───────────────────────────┘
```

**All business logic lives on the backend** — CSV parsing/validation, harvesting math, the daily
water-balance simulation, scenario comparison, and PDF/CSV generation are pure functions in
`backend/src/calc` and `backend/src/services`. The frontend is a presentation layer that calls the API.

> **Graceful degradation:** if `MONGODB_URI` is not set, calculation endpoints still work — only
> database-backed endpoints (datasets, scenarios, reports history) return `503`.

---

## 🧰 Tech Stack

### Frontend
| Tech | Version | Role |
|------|---------|------|
| Next.js (App Router) | `16.5.0` | React framework / routing |
| React | `19.3.1` | UI library |
| TypeScript | `^5` | Types |
| Tailwind CSS | `4.3.3` | Styling |
| shadcn/ui | — | UI primitives (button, card, dialog, table…) |
| Recharts | `^3.11.3` | Charts |
| Axios | `^1.8.4` | HTTP client |
| Lucide React | `^1.87.0` | Icons |
| date-fns | `^4.4.0` | Date utilities |
| sonner | `^2.0.8` | Toasts |

### Backend
| Tech | Version | Role |
|------|---------|------|
| Node.js | 20+ (22 recommended) | Runtime |
| Express | `^4.21.2` | HTTP server |
| TypeScript | `^5.8.2` | Types |
| Mongoose | `^9.13.2` | MongoDB ODM |
| MongoDB Atlas | — | Database |
| Zod | `^4.6.7` | Request validation |
| Multer | `^1.4.5-lts.1` | File (CSV) upload |
| csv-parse | `^5.6.0` | CSV parsing |
| jsPDF + jspdf-autotable | `^2.5.2` / `^3.8.4` | PDF reports |
| Vitest + Supertest | `^3.1.1` / `^7.0.0` | Tests |
| tsx | `^4.19.3` | Dev TS runner |

---

## 📁 Project Structure

```
Waterharvest_planner/
├── data/                         # Sample rainfall CSVs (used by "Seed from /data")
├── docs/
│   └── ER_DIAGRAM.md             # Full entity-relationship documentation
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx          # Public landing page  (/)
│       │   └── (app)/            # Authenticated-shell route group (shared AppShell)
│       │       ├── dashboard/        # /dashboard
│       │       ├── rainfall/upload/  # /rainfall/upload
│       │       ├── rainfall/analysis/# /rainfall/analysis
│       │       ├── calculator/       # /calculator
│       │       ├── tank-simulator/   # /tank-simulator
│       │       ├── scenarios/        # /scenarios
│       │       ├── reports/          # /reports
│       │       ├── site-profile/     # /site-profile
│       │       ├── projects/         # /projects
│       │       └── settings/         # /settings
│       └── components/
│           ├── layout/           # AppShell, Sidebar, Topbar
│           ├── common/           # StatCard, PageHeader, DatasetSelector, Empty/Error/Loading…
│           ├── charts/           # RainfallBar, HarvestLine, TankStorage, DemandVsSupply…
│           └── ui/               # shadcn/ui primitives
└── backend/
    └── src/
        ├── server.ts             # Entry point (loads .env, connects DB, listens)
        ├── app.ts                # Express app factory + route registration
        ├── config/db.ts          # Mongoose connection helper
        ├── models/               # 6 Mongoose models (+ index.ts)
        ├── routes/               # 7 Express routers
        ├── calc/                 # Pure calc: harvesting, tank-simulation, scenario, aggregate
        ├── csv/                  # parse.ts + validate.ts
        ├── services/             # recordsLoader, reportGenerator (PDF/CSV)
        ├── validation/schemas.ts # Zod request schemas
        ├── middleware/           # errorHandler + HttpError
        ├── utils/response.ts     # ok()/fail() response envelope
        └── types/index.ts        # Shared TS interfaces
```

---

## ✅ Prerequisites

- **Node.js 20+** (Node 22 recommended — backend `@types/node` is `^22`)
- **npm** (bundled with Node)
- A **MongoDB Atlas** connection string (or a local MongoDB). *Optional for calculation-only use.*

---

## 🚀 Getting Started

```bash
# 1. Clone
git clone <repo-url>
cd Waterharvest_planner

# 2. Backend
cd backend
npm install
cp .env.example .env          # then edit .env (see below)
npm run dev                   # starts API on http://localhost:5000

# 3. Frontend (in a new terminal)
cd ../frontend
npm install
cp .env.example .env.local    # then edit .env.local (see below)
npm run dev                   # starts UI on http://localhost:3000
```

Then open **<http://localhost:3000>**. First-time flow:
`/rainfall/upload` (upload or seed a dataset) → `/site-profile` (optional) → `/calculator` →
`/tank-simulator` → `/scenarios` → `/reports`.

> On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

---

## 🔐 Environment Configuration

### Backend — `backend/.env`
```env
PORT=5000
MONGODB_URI=your-mongodb-atlas-connection-string
FRONTEND_URL=http://localhost:3000
```

### Frontend — `frontend/.env.local`
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

---

## 📥 Rainfall Dataset Format

Place CSVs in `data/` (e.g. `Madurai_Daily_Rainfall_November_2026_Clean.csv`) and use **Seed from
/data**, or upload directly in the UI at `/rainfall/upload`.

| Column | Required | Notes |
|--------|----------|-------|
| `date` | ✅ | Format `yyyy-mm-dd` |
| `district` | ✅ | District name |
| `daily_rainfall_mm` | ✅ | Numeric `>= 0` (`0` is valid) |
| `daily_normal_mm` | optional | Climatological normal for comparison |
| `source_file` | optional | Provenance tag |

Validation catches: missing dates, duplicate dates, negative/non-numeric rainfall, malformed rows.

---

## 🖥 Application Pages

| Route | Page | What you can do |
|-------|------|-----------------|
| `/` | Landing | Marketing overview, feature grid, 3-step workflow |
| `/dashboard` | Dashboard | Auto-runs all calcs for a dataset → 8 KPI cards + 5 charts |
| `/rainfall/upload` | Upload | Validate & preview CSVs, commit, manage/delete datasets, seed from `/data` |
| `/rainfall/analysis` | Analysis | Explore records: KPIs, bar & vs-normal charts, monthly + daily tables |
| `/calculator` | Calculator | Harvesting potential (total/monthly/daily) with material presets |
| `/tank-simulator` | Simulator | Daily water-balance sim, 9 KPIs, charts, full table, CSV export, save scenario |
| `/scenarios` | Scenarios | Compare capacities (with recommendation) + multi-parameter scenario builder |
| `/reports` | Reports | Preview, download PDF, export CSV; saved-report history |
| `/site-profile` | Site Profile | Create/edit/activate building & roof profiles |
| `/projects` | Projects | Browse saved profiles & scenarios; view persisted simulation results |
| `/settings` | Settings | API/DB health, CSV format reference, clear local cache |

---

## 🔌 API Reference

Base URL: `http://localhost:5000/api`. All responses use a `{ success, data }` envelope.

<details>
<summary><strong>Site Profiles</strong> — <code>/site-profiles</code></summary>

| Method | Path | Description |
|--------|------|-------------|
| GET | `/site-profiles` | List all |
| POST | `/site-profiles` | Create (auto-computes `roofArea = length × width`) |
| GET | `/site-profiles/:id` | Get one |
| PUT | `/site-profiles/:id` | Update (partial) |
| DELETE | `/site-profiles/:id` | Delete |
</details>

<details>
<summary><strong>Rainfall</strong> — <code>/rainfall</code></summary>

| Method | Path | Description |
|--------|------|-------------|
| POST | `/rainfall/upload` | Upload CSV / `csvText` → Dataset + Records (`?preview=1` = parse only) |
| POST | `/rainfall/seed` | Import all CSVs from `data/` |
| GET | `/rainfall/datasets` | List datasets |
| GET | `/rainfall/datasets/:id` | Dataset + live record count |
| DELETE | `/rainfall/datasets/:id` | Delete dataset **+ cascade records** |
| GET | `/rainfall/records?datasetId=` | List daily records |
| GET | `/rainfall/summary?datasetId=` | Aggregated statistics |
</details>

<details>
<summary><strong>Calculate</strong> — <code>/calculate</code> (stateless)</summary>

| Method | Path | Description |
|--------|------|-------------|
| POST | `/calculate/harvest` | Daily + monthly harvested volume (no DB write) |
</details>

<details>
<summary><strong>Simulate & Scenarios</strong> — <code>/simulate</code>, <code>/scenarios</code></summary>

| Method | Path | Description |
|--------|------|-------------|
| POST | `/simulate/tank` | Run simulation; persists Scenario + Results if `save:true` |
| GET | `/scenarios` | List saved scenarios |
| GET | `/scenarios/:id` | Scenario **+ its daily results** |
| DELETE | `/scenarios/:id` | Delete scenario **+ cascade results** |
| POST | `/scenarios/compare` | Compare tank capacities (in-memory) |
| POST | `/scenarios/compare-custom` | Compare multi-parameter scenarios (in-memory) |
</details>

<details>
<summary><strong>Reports</strong> — <code>/reports</code></summary>

| Method | Path | Description |
|--------|------|-------------|
| GET | `/reports` | List report history |
| POST | `/reports` | Create metadata record |
| POST | `/reports/preview` | Compute full report JSON (`saveReport:true` → log) |
| POST | `/reports/generate-pdf` | Compute + stream PDF |
| POST | `/reports/export-csv` | Compute + stream CSV |
| GET | `/reports/:id` | Get one |
| DELETE | `/reports/:id` | Delete |
</details>

<details>
<summary><strong>Health</strong> — <code>/health</code></summary>

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | API status + `dbConfigured` / `dbConnected` |
</details>

---

## 🔬 The Water-Balance Simulation

For each day, `backend/src/calc/tank-simulation.ts` computes:

```
inflow         = roofArea × dailyRainfallMm × efficiency      # harvest formula
available      = previousStorage + inflow
overflow       = max(0, available − tankCapacity)             # tank full → spills
afterOverflow  = min(available, tankCapacity)
suppliedDemand = min(afterOverflow, dailyDemand)              # capped by water on hand
unmetDemand    = dailyDemand − suppliedDemand
finalStorage   = afterOverflow − suppliedDemand              # → next day's previousStorage
```

**Summary metrics:** `demandMetPct`, `daysFullyMet`, `daysWithSupply`, `remainingAutonomyDays`,
and totals for rainfall / inflow / overflow / supplied / unmet.

---

## 🗃 Data Model (ER)

MongoDB with 6 collections linked by ObjectId foreign keys (no embedded docs, no many-to-many):

```
SiteProfile      ──1──<  TankScenario       (siteId,   optional)
RainfallDataset  ──1──<  TankScenario       (datasetId, optional)
RainfallDataset  ──1──<  RainfallRecord     (datasetId, required · cascade delete)
TankScenario     ──1──<  SimulationResult   (scenarioId, required · cascade delete)
TankScenario     ──1──<  Report             (scenarioId, optional)
```

📖 Full field-level documentation + Mermaid diagrams: **[docs/ER_DIAGRAM.md](docs/ER_DIAGRAM.md)**

---

## 🧪 Testing & Verification

### Backend
```bash
cd backend
npm run typecheck     # tsc --noEmit
npm run build         # tsc + tsc-alias
npm test              # vitest run (unit + integration)
```
Tests live in `backend/tests/` — unit tests for `harvesting`, `aggregate`, `csv-parse`,
`tank-simulation`, `scenario`, plus a Supertest `integration/api.test.ts`.

### Frontend
```bash
cd frontend
npm run typecheck     # tsc --noEmit
npm run lint          # eslint
npm run build         # next build
```

---

## 📜 npm Scripts

### Frontend
| Script | Command |
|--------|---------|
| `dev` | `next dev -p 3000` |
| `build` | `next build` |
| `start` | `next start -p 3000` |
| `lint` | `eslint` |
| `typecheck` | `tsc --noEmit` |

### Backend
| Script | Command |
|--------|---------|
| `dev` | `tsx watch src/server.ts` |
| `build` | `tsc -p tsconfig.json && tsc-alias -p tsconfig.json` |
| `start` | `node dist/server.js` |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` |
| `test:watch` | `vitest` |

---

## 🛠 Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| Datasets/scenarios return `503` | `MONGODB_URI` not set or DB unreachable — check `backend/.env` and `/settings` |
| Frontend can't reach API | `NEXT_PUBLIC_API_URL` wrong, or backend not running on `:5000` |
| CORS errors | `FRONTEND_URL` in `backend/.env` must match the frontend origin |
| "Seed from /data" finds nothing | Put `.csv` files in the project-root `data/` folder |
| CSV rejected on upload | Check required columns & `yyyy-mm-dd` date format; fix flagged rows |
| Port already in use | Change `PORT` (backend) or the `-p` flag (frontend) |

---

<p align="center"><em>WaterHarvest Planner — results are planning estimates, not engineering guarantees.</em></p>
