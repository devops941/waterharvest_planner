# WaterHarvest Planner — Entity Relationship Documentation

**Database:** MongoDB (NoSQL, document store) via **Mongoose ODM** — hosted on MongoDB Atlas (cloud).
**Backend:** Express + TypeScript.

> All diagrams below use [Mermaid](https://mermaid.js.org/). They render on GitHub, in VS Code
> (install *"Markdown Preview Mermaid Support"*, then `Ctrl+Shift+V`), and on <https://mermaid.live>
> (where you can export PNG / SVG / PDF).

---

## 1. Full ER Diagram (crow's-foot notation)

```mermaid
erDiagram
    SiteProfile ||--o{ TankScenario : "designed for (siteId, optional)"
    RainfallDataset ||--o{ TankScenario : "simulated with (datasetId, optional)"
    RainfallDataset ||--o{ RainfallRecord : "contains (datasetId, required)"
    TankScenario ||--o{ SimulationResult : "produces daily (scenarioId, required)"
    TankScenario ||--o{ Report : "summarized by (scenarioId, optional)"

    SiteProfile {
        ObjectId _id PK
        String buildingName "required, trimmed"
        String district "required, indexed"
        String siteDescription "optional"
        Number roofLength "optional, min 0 (m)"
        Number roofWidth "optional, min 0 (m)"
        Number roofArea "required, min 0 (m^2) - auto = L x W"
        String roofMaterial "enum: Concrete|Metal sheet|Tiles|Other"
        Number efficiency "required, 0..1 (runoff coeff)"
        Number initialStorage "required, min 0 (L)"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    RainfallDataset {
        ObjectId _id PK
        String district "required"
        Date startDate "required"
        Date endDate "required"
        String source "required (CSV origin)"
        String verificationStatus "enum: unverified|verified|provisional"
        Number recordCount "required, min 0"
        Number totalRainfallMm "required, min 0"
        Date uploadedAt "default now"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    RainfallRecord {
        ObjectId _id PK
        ObjectId datasetId FK "required -> RainfallDataset"
        Date date "required"
        String district "required"
        Number dailyRainfallMm "required, min 0"
        Number dailyNormalMm "nullable (climatic normal)"
        String sourceFile "optional"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    TankScenario {
        ObjectId _id PK
        ObjectId siteId FK "optional -> SiteProfile"
        ObjectId datasetId FK "optional -> RainfallDataset"
        Number tankCapacity "required, min 0 (L)"
        Number initialStorage "required, min 0 (L)"
        Number dailyDemand "required, min 0 (L/day)"
        Number efficiency "required, 0..1"
        Number roofArea "required, min 0 (m^2)"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    SimulationResult {
        ObjectId _id PK
        ObjectId scenarioId FK "required, indexed -> TankScenario"
        Date date "required"
        Number rainfall "required, min 0 (mm)"
        Number inflow "required, min 0 (L)"
        Number overflow "required, min 0 (L)"
        Number suppliedDemand "required, min 0 (L)"
        Number unmetDemand "required, min 0 (L)"
        Number finalStorage "required, min 0 (L)"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    Report {
        ObjectId _id PK
        ObjectId scenarioId FK "optional -> TankScenario"
        String reportName "required, trimmed"
        Mixed meta "free-form JSON, default {}"
        Date createdAt "auto"
        Date updatedAt "auto"
    }
```

---

## 2. What each entity represents (domain meaning)

| Entity | Real-world concept | Who creates it |
|--------|--------------------|----------------|
| **SiteProfile** | A physical building / catchment — the *roof* that collects rainwater (the "where"). | `POST /api/site-profiles` |
| **RainfallDataset** | The *header / envelope* for one imported CSV batch of daily rainfall for a district (summary metadata). | `POST /api/rainfall/upload` or `/seed` |
| **RainfallRecord** | One *single day's* measured rainfall — the atomic time-series datum. | Bulk `insertMany` during CSV upload |
| **TankScenario** | A saved *"what-if" tank design* — capacity, demand, roof, efficiency parameters. | `POST /api/simulate/tank` with `save:true` |
| **SimulationResult** | One *day's row* in the water-balance ledger for a scenario (inflow/overflow/supply/storage). | Bulk `insertMany` after scenario save |
| **Report** | A lightweight *audit stub* recording that a report was generated + its key metrics (not the PDF itself). | `POST /api/reports` or report endpoints with `saveReport:true` |

---

## 3. Relationships in detail

| # | Parent (1) | Child (many) | FK field | Optional? | On parent delete |
|---|------------|--------------|----------|-----------|------------------|
| 1 | RainfallDataset | RainfallRecord | `datasetId` | **required** | **cascade delete** all records |
| 2 | TankScenario | SimulationResult | `scenarioId` | **required** | **cascade delete** all results |
| 3 | SiteProfile | TankScenario | `siteId` | optional | no cascade (orphan FK remains) |
| 4 | RainfallDataset | TankScenario | `datasetId` | optional | no cascade |
| 5 | TankScenario | Report | `scenarioId` | optional | no cascade |

**Cardinality legend (crow's-foot):** `||` = exactly one · `o{` = zero-or-many.

**Notes**
- All links are Mongoose `ref` **ObjectId foreign keys** — there are **no embedded sub-documents** and **no many-to-many** relationships (so no join tables; this is document-style, not relational).
- **Unique constraint:** `RainfallRecord` has a unique compound index on `(datasetId, date)` — the same day cannot be imported twice into one dataset (duplicate uploads are silently skipped).

---

## 4. Data flow / entity lifecycle

How records come to life and feed one another:

```mermaid
flowchart TD
    A["User uploads rainfall CSV<br/>POST /api/rainfall/upload"] --> B["RainfallDataset<br/>(1 summary header)"]
    A --> C["RainfallRecord x N<br/>(1 per day, bulk insert)"]
    B -.->|datasetId| C

    D["User defines roof<br/>POST /api/site-profiles"] --> E["SiteProfile"]

    F["User runs simulation<br/>POST /api/simulate/tank (save:true)"] --> G["TankScenario<br/>(design params)"]
    E -.->|siteId optional| G
    B -.->|datasetId optional| G
    C ==>|feeds water-balance calc| H

    G --> H["SimulationResult x N<br/>(daily water-balance ledger)"]

    I["User generates report<br/>POST /api/reports/preview|generate-pdf (saveReport:true)"] --> J["Report<br/>(audit stub + key metrics)"]
    G -.->|scenarioId optional| J
    C ==>|re-run in-memory| I

    J -.->|on-demand, not stored| K[["PDF / CSV<br/>streamed to browser"]]
```

**Key flow facts**
- Uploading a CSV creates **one** `RainfallDataset` + **many** `RainfallRecord` rows in the same request.
- A `TankScenario` is persisted **only** when the request sends `save: true`; otherwise the simulation is computed in-memory and thrown away.
- `SimulationResult` rows are written **only** alongside a saved scenario, one document per day.
- Reports **re-run the simulation in-memory** from raw `RainfallRecord` data — they do **not** read the persisted `SimulationResult` rows. The `Report` document stores only metadata; the actual PDF/CSV is generated on demand and streamed.

---

## 5. The core computed logic (water-balance simulation)

`SimulationResult` rows are **derived**, not user-entered. For each day the engine
(`backend/src/calc/tank-simulation.ts`) computes:

```
inflow        = roofArea × dailyRainfallMm × efficiency      // harvest formula
available     = previousStorage + inflow
overflow      = max(0, available − tankCapacity)
afterOverflow = min(available, tankCapacity)
suppliedDemand = min(afterOverflow, dailyDemand)
unmetDemand    = dailyDemand − suppliedDemand
finalStorage   = afterOverflow − suppliedDemand              // → next day's previousStorage
```

**Inputs:** `TankScenario` params (`roofArea`, `efficiency`, `tankCapacity`, `initialStorage`,
`dailyDemand`) + the ordered `RainfallRecord[]` of a dataset.
**Outputs:** one `SimulationResult` per day + a summary (`demandMetPct`, `daysFullyMet`,
`remainingAutonomyDays`, totals).

---

## 6. API endpoints grouped by entity

### SiteProfile — `/api/site-profiles`
| Method | Path | Action |
|--------|------|--------|
| GET | `/api/site-profiles` | List all |
| POST | `/api/site-profiles` | Create (auto-computes `roofArea = length × width`) |
| GET | `/api/site-profiles/:id` | Get one |
| PUT | `/api/site-profiles/:id` | Update (partial) |
| DELETE | `/api/site-profiles/:id` | Delete |

### RainfallDataset + RainfallRecord — `/api/rainfall`
| Method | Path | Action |
|--------|------|--------|
| POST | `/api/rainfall/upload` | Upload CSV → create Dataset + bulk Records (`?preview=1` = parse only) |
| POST | `/api/rainfall/seed` | Import all CSVs from `/data` |
| GET | `/api/rainfall/datasets` | List datasets |
| GET | `/api/rainfall/datasets/:id` | Get dataset + live `recordCount` |
| DELETE | `/api/rainfall/datasets/:id` | Delete dataset **+ cascade records** |
| GET | `/api/rainfall/records?datasetId=` | List daily records |
| GET | `/api/rainfall/summary?datasetId=` | Aggregated stats |

### Harvest calc (stateless) — `/api/calculate`
| Method | Path | Action |
|--------|------|--------|
| POST | `/api/calculate/harvest` | Daily + monthly harvested volume (no DB write) |

### TankScenario + SimulationResult — `/api/simulate`, `/api/scenarios`
| Method | Path | Action |
|--------|------|--------|
| POST | `/api/simulate/tank` | Run simulation; persists Scenario + Results if `save:true` |
| GET | `/api/scenarios` | List saved scenarios |
| GET | `/api/scenarios/:id` | Get scenario **+ its daily SimulationResults** |
| DELETE | `/api/scenarios/:id` | Delete scenario **+ cascade results** |
| POST | `/api/scenarios/compare` | Compare capacities (in-memory only) |
| POST | `/api/scenarios/compare-custom` | Compare multi-param scenarios (in-memory only) |

### Report — `/api/reports`
| Method | Path | Action |
|--------|------|--------|
| GET | `/api/reports` | List report stubs |
| POST | `/api/reports` | Create metadata record |
| POST | `/api/reports/preview` | Compute full report JSON (`saveReport:true` → save stub) |
| POST | `/api/reports/generate-pdf` | Compute + stream PDF |
| POST | `/api/reports/export-csv` | Compute + stream CSV |
| GET | `/api/reports/:id` | Get one |
| DELETE | `/api/reports/:id` | Delete |

---

## 7. Indexes & constraints

| Collection | Index | Purpose |
|------------|-------|---------|
| SiteProfile | `district` | Fast lookup by district |
| RainfallDataset | compound `{ district: 1, startDate: 1 }` | Range/district queries |
| RainfallRecord | **unique** `{ datasetId: 1, date: 1 }` | Prevent duplicate daily rows |
| RainfallRecord | `{ district: 1, date: 1 }` | District time-series queries |
| SimulationResult | `scenarioId` | Fetch all rows for a scenario |

All collections carry Mongoose `timestamps: true` → automatic `createdAt` / `updatedAt`.
