# Hisabify — Split Smart. Stay Sorted.

Hisabify is a smart and simple expense-sharing application that helps friends, roommates, families, and travel groups manage shared expenses without confusion — with **no login or signup walls**.

**Developed by Deepak Gupta**

---

## Features

- **Direct Dashboard Access:** Opens straight into the dashboard without login or registration.
- **Groups & Participants:** Create groups for trips, roommates, families, or clubs and add participants by name (no account required).
- **4 Exact Split Modes:** Equal, Custom Exact, Percentage (Largest Remainder Method), and Shares/Ratios — computed in integer paise/cents so shares always sum strictly to the total bill.
- **Smart Debt Simplification:** Automatically computes the minimum number of payments needed to settle everyone up.
- **Full CRUD & Filtering:** Add, edit, delete expenses; record and undo settlements; search and filter by group, category, and date range; export CSV reports.
- **Visual Insights:** 6-month spending bar chart, interactive category donut chart, and group settlement progress ring.
- **Categories:** `Food`, `Travel`, `Shopping`, `Rent`, `Groceries`, `Entertainment`, and `Others`.
- **Real-Time Sync:** Socket.IO live workspace updates and payment notifications when connected to the Node.js backend + MongoDB Atlas.
- **Resilient Offline Mode:** When deployed frontend-only without `VITE_API_URL`, Hisabify runs in persistent browser storage (with an in-memory fallback if storage is restricted) and clearly shows a status banner if a configured backend is unreachable.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS v4, Framer Motion, React Router 6, Axios, Socket.IO Client
- **Backend:** Node.js (>=18), Express 4, MongoDB + Mongoose 8, Socket.IO 4, Zod, Nodemailer (optional SMTP)
- **Hosting Architecture:**
  - Frontend → **Vercel** (static Vite build)
  - Backend + Socket.IO → **Render Web Service** (persistent Node.js server)
  - Database → **MongoDB Atlas**

---

## Folder Structure

```text
hisabify/
├── render.yaml                  # Render Web Service deployment blueprint
├── .gitignore
├── README.md
├── backend/
│   ├── config/db.js             # MongoDB connection & DB health middleware
│   ├── middleware/auth.js       # Auth-free workspace primary user resolver
│   ├── middleware/validation.js # Zod request validation schemas
│   ├── models/                  # User, Group, Expense, Settlement schemas
│   ├── routes/                  # workspace, groups, expenses, allExpenses
│   ├── utils/                   # settleUp.js, asyncHandler.js, email.js
│   ├── tests/settleUp.test.js   # Unit tests for split & settlement math
│   ├── .env.example
│   ├── package.json
│   └── server.js                # Express + Socket.IO server & /api/health
└── frontend/
    ├── public/favicon.svg
    ├── src/components/          # AppLayout, Logo, Icons, Charts, Modals
    ├── src/context/             # HisabifyContext (state, errors, Socket.IO)
    ├── src/pages/               # Dashboard, Groups, GroupView, AllExpenses, Balances, Activity, About
    ├── src/utils/               # api.js, socket.js, dataService.js, calculations.js, currency.js
    ├── .env.example
    ├── package.json
    └── vercel.json              # SPA route rewrites for Vercel
```

---

## Run Locally (Beginner-Friendly)

### 1. Start the Frontend Only (Quickest)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Hisabify works immediately in Local Storage mode.

### 2. Run Full-Stack (Frontend + Backend + MongoDB)

**Backend terminal:**
```bash
cd backend
npm install
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
```
Edit `backend/.env` and set your `MONGO_URI` (local MongoDB or MongoDB Atlas connection string):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hisabify
CLIENT_URL=http://localhost:5173
```
Start the backend:
```bash
npm run dev
```
Verify health endpoint: open `http://localhost:5000/api/health`.

**Frontend terminal:**
```bash
cd frontend
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
npm install
npm run dev
```
When `VITE_API_URL=http://localhost:5000/api` is set and MongoDB is connected, the header status badge automatically switches to **Live Sync** with real-time Socket.IO updates.

### 3. Run Math Unit Tests
```bash
cd backend
npm test
```

---

## Production Deployment Guide

> **Why separate hosts?** Socket.IO needs a persistent Node.js server process. Vercel Serverless Functions spin down between requests, so **Vercel hosts the frontend** and **Render hosts the backend + Socket.IO**.

### Step 1: Set Up MongoDB Atlas (Database)
1. Sign up at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free **M0 Cluster**.
2. Go to **Database Access** → add a database user (save the username & password).
3. Go to **Network Access** → Add IP Address → allow `0.0.0.0/0` (for Render dynamic IPs).
4. Click **Connect → Drivers** and copy your connection string (`mongodb+srv://...`).

### Step 2: Deploy Backend on Render
1. Push your updated code to GitHub.
2. In Render, click **New → Web Service** and connect your GitHub repository (or use the included `render.yaml` blueprint).
3. Configure:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Add Environment Variables on Render:
   - `NODE_ENV` = `production`
   - `MONGO_URI` = your MongoDB Atlas connection string
   - `CLIENT_URL` = your Vercel frontend URL (e.g. `https://hisabify.vercel.app`) — no trailing slash
   - `ALLOW_VERCEL_PREVIEWS` = `true` (optional, allows Vercel preview deployments)
   - Leave `SMTP_*` empty unless you want email notifications.
5. Deploy and copy your Render URL (e.g. `https://hisabify-api.onrender.com`). Test `https://hisabify-api.onrender.com/api/health` to confirm `"db": "connected"`.

### Step 3: Deploy Frontend on Vercel
1. In Vercel, open your project (or **Add New → Project**) and import the same GitHub repository.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variables on Vercel:
   - `VITE_API_URL` = `https://your-render-url.onrender.com/api`
   - `VITE_SOCKET_URL` = `https://your-render-url.onrender.com` *(optional — auto-derived from `VITE_API_URL` if omitted)*
4. Redeploy Vercel!
5. Finally, double-check that Render's `CLIENT_URL` matches your exact Vercel URL (`https://your-app.vercel.app`), and redeploy Render if you updated it.

---

## Credits

**Hisabify** — *Split Smart. Stay Sorted.*  
Developed by **Deepak Gupta**
