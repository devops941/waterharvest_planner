# WaterHarvest Planner

Rooftop Rainwater Harvesting Potential Estimator, Daily Tank Storage Simulator, Scenario Comparator, and PDF/CSV Report Generator.

## Architecture

The project is organized into two standalone applications:

- **`frontend/`** — Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Axios, Lucide Icons (`http://localhost:3000`)
- **`backend/`** — Node.js, Express.js, TypeScript, MongoDB Atlas (Mongoose), Zod, Multer, `csv-parse`, `jsPDF` (`http://localhost:5000`)

All database operations, CSV parsing/validation, harvesting calculations, daily tank water-balance simulations, scenario comparisons, and PDF/CSV report generation run on the backend REST API.

## Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:

```env
PORT=5000
MONGODB_URI=your-mongodb-atlas-connection-string
FRONTEND_URL=http://localhost:3000
```

### Frontend (`frontend/.env.local`)

Copy `frontend/.env.example` to `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

## Rainfall Dataset

Place `Madurai_Daily_Rainfall_November_2026_Clean.csv` in `data/` (or upload it directly in the UI at `/rainfall/upload`).

Expected CSV columns:
- `date` (`yyyy-mm-dd`)
- `district`
- `daily_rainfall_mm` (numeric `>= 0`; `0` is valid)
- `daily_normal_mm` (optional)
- `source_file` (optional)

## Running the Application

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Testing & Verification

### Backend

```bash
cd backend
npm run typecheck
npm run build
npm test
```

### Frontend

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```
