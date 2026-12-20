# Hisabify

**Split Smart. Stay Sorted.**

Hisabify is a smart and simple expense-sharing application that helps friends, roommates, families and travel groups manage shared expenses without confusion.

> Designed & Developed by **Deepak Gupta**

---

## Highlights

- **Instant Access (No Login or Signup):** Opens directly on the dashboard — start creating groups and splitting bills immediately.
- **Modern Fintech SaaS UI:** Deep navy, violet, purple, and crisp white theme with responsive desktop sidebar, mobile drawer, and bottom tab navigation.
- **4 Mathematically Accurate Split Modes:**
  - **Equal** (integer paise/cent remainder distribution so shares sum strictly to the bill total)
  - **Custom Exact Amounts** (with real-time validation)
  - **Percentage Splits** (Largest Remainder Method rounding)
  - **Shares / Ratios** (e.g., 2:1:1)
- **Smart Debt Simplification:** Computes the minimum number of payments needed to settle everyone's balances.
- **Rich Categories & Analytics:** Track `Food`, `Travel`, `Shopping`, `Rent`, `Groceries`, `Entertainment`, and `Others` with a 6-month spending bar chart and interactive category donut chart.
- **Full Expense Management:** Create, edit, delete, search, filter by group/category/date range, sort, and export CSV reports.
- **Clearly Labeled Demo Data:** First-time visitors can explore sample groups tagged with a `DEMO` badge and clear them in one click to start fresh.
- **Dual-Mode Persistence:** Connects seamlessly to Express + MongoDB + Socket.IO when configured, and transparently falls back to persistent browser `localStorage` when deployed frontend-only.

---

## Project Structure

```text
hisabify/
├── backend/
│   ├── config/db.js             # MongoDB connection
│   ├── middleware/auth.js       # Auth-free primary workspace resolver
│   ├── middleware/validation.js # Zod request validation
│   ├── models/                  # User, Group, Expense, Settlement schemas
│   ├── routes/                  # workspace, groups, expenses, allExpenses
│   ├── utils/settleUp.js        # Integer-cent balance & simplification engine
│   ├── utils/email.js           # Optional SMTP notification helper
│   ├── tests/settleUp.test.js   # Unit tests for all split & settle math
│   ├── .env.example
│   └── server.js
└── frontend/
    ├── public/favicon.svg       # Hisabify SVG favicon
    ├── src/components/          # AppLayout, Logo, Icons, Charts, Modals
    ├── src/context/             # HisabifyContext (global state & modals)
    ├── src/pages/               # Dashboard, Groups, GroupView, AllExpenses, Balances, Activity, About
    ├── src/utils/               # calculations, dataService, currency, demoData
    ├── .env.example
    └── vercel.json
```

---

## Run Locally

### 1. Run Frontend (Works immediately with Local Storage mode)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Hisabify opens straight on the Dashboard.

### 2. Run Backend + MongoDB (Optional for cloud/multi-device persistence)

```bash
cd backend
npm install
cp .env.example .env    # PowerShell: Copy-Item .env.example .env
```

Update `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hisabify
CLIENT_URL=http://localhost:5173
```

Start the API server:

```bash
npm run dev
```

And in `frontend/.env` (copy from `frontend/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Restart the frontend dev server — the top status badge switches from **Local Storage** to **Live Sync** automatically.

### 3. Run Math Unit Tests

```bash
cd backend
npm test
```

---

## Deploying on Vercel & Cloud Backend

### Frontend on Vercel
1. Push this project to GitHub.
2. Go to **Vercel → New Project** and import the repository.
3. Set **Root Directory** to `frontend`.
4. Framework Preset is auto-detected as **Vite** (`npm run build` → `dist`).
5. **(Optional)** If using a deployed backend, add Environment Variables:
   - `VITE_API_URL` = `https://your-hisabify-api.onrender.com/api`
   - `VITE_SOCKET_URL` = `https://your-hisabify-api.onrender.com`
   *(If omitted, Hisabify automatically works in persistent browser mode on Vercel!)*
6. Deploy — `vercel.json` handles SPA client-side routing automatically.

### Backend + Database Deployment (Optional for Live Multi-Device Sync)
- **Database:** Create a free **MongoDB Atlas** cluster and copy the connection string into `MONGO_URI`.
- **Backend API:** Deploy `backend/` to **Render**, **Railway**, or **Fly.io** (persistent Node process required for Socket.IO):
  - Root directory: `backend`
  - Build command: `npm install`
  - Start command: `npm start`
  - Env vars: `MONGO_URI`, `CLIENT_URL` (your Vercel URL), `PORT`

---

## License & Credit

Designed & Developed by **Deepak Gupta**  
Hisabify — *Split Smart. Stay Sorted.*
