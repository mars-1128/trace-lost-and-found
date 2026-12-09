# TRACE — AI Lost & Found Detective

**Hackathon:** PromptWars X NI — PS 01 (The Lost & Found Detective)  
**Stack:** React 19 + Vite + Tailwind CSS • Node.js + Express • Firebase Auth & Firestore (Spark Free) • Supabase Storage (Free Private Bucket) • Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite` with automatic model failover)

---

## Key Features
1. **Multi-Agent Detective Architecture**:
   - **Agent 1 (Intake & Vision)**: Validates and uploads photos to a private Supabase Storage bucket, downloads the stored image on the backend, and runs Gemini Vision to extract object type, category, colors, brand, shape/material, visible text, patterns, and distinctive features.
   - **Agent 2 (Intelligent Matching)**: Compares both text descriptions and AI-extracted image features across Firestore `lostItems` / `foundItems`, ranks candidates with confidence scores and reasons (never overclaiming certainty), and displays side-by-side image comparisons.
   - **Agent 3 (Ownership Verification)**: Generates non-leaking verification questions from private server-side clues (`privateItemClues`), evaluates claimant answers with Gemini, and requires explicit confirmation.
   - **Agent 4 (Notification & Guided Recovery)**: Sends in-app alerts, tracks recovery stages, and enforces a **Human Approval Gate** before revealing safe campus handoff details or marking an item recovered.
2. **Visible Agent Execution Trace**: Live `Goal → Editable Plan → Tool Call → Observation → Replanning → Human Approval → Final Result` console powered by Gemini native function calling.
3. **100% Free-Tier & Privacy-First**: Zero credit cards, zero Firebase Blaze billing, private Supabase bucket with 15-minute signed URLs, magic-byte file verification, prompt-injection sanitization, and strict `firestore.rules`.

---

## Local Setup

### 1. Environment Variables
- Copy `.env.example` to `.env` in the root folder and add your public Firebase Web App config (`VITE_FIREBASE_*`) and `VITE_API_BASE_URL=http://localhost:5000`.
- Copy `server/.env.example` to `server/.env` and add your backend-only credentials (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET_NAME=trace-item-images`, and `FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json`).
- Place your Firebase Admin service account JSON at `server/firebase-service-account.json` (gitignored).

### 2. Install Dependencies
```powershell
npm install
npm install --prefix server
```

### 3. Verify Connections & Run Tests
```powershell
npm test
npm test --prefix server
npm run check:connections --prefix server
npm run test:auth --prefix server
npm run test:e2e --prefix server
npm run lint
npm run build
```

### 4. Run Locally
Open two terminals:
```powershell
# Terminal 1: Backend API (port 5000)
npm run dev --prefix server

# Terminal 2: React Frontend (port 5173)
npm run dev
```

---

## Free-Tier Deployment Guide (Vercel + Render)

1. **Backend — Render Free Web Service** (keeps the existing Express server intact, zero credit card):
   - Push this repo to GitHub and create a new **Web Service** on [render.com](https://render.com/) using [render.yaml](file:///c:/Users/MARS/OneDrive/Desktop/Gen%20AI%20Hack3/render.yaml) (`Root Directory: server`, `Build Command: npm install`, `Start Command: npm start`, `Plan: Free`).
   - Add these secret Environment Variables in Render:
     - `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite` *(with automatic failover to `gemini-3.5-flash`, `gemini-3.6-flash`, `gemini-3.1-flash-lite`)*
     - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET_NAME=trace-item-images`
     - `FIREBASE_SERVICE_ACCOUNT_JSON` *(paste the full single-line JSON of your Firebase service account)*
     - `CLIENT_ORIGIN` *(set to your Vercel URL + localhost, e.g. `https://trace-lost-and-found.vercel.app,http://localhost:5173`)*
2. **Frontend — Vercel Hobby Free Tier** (non-commercial hackathon/student project, zero credit card):
   - Import the GitHub repo in [vercel.com](https://vercel.com/) (`Framework Preset: Vite`, uses [vercel.json](file:///c:/Users/MARS/OneDrive/Desktop/Gen%20AI%20Hack3/vercel.json) SPA routing).
   - Add Environment Variables in Vercel:
     - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
     - `VITE_API_BASE_URL` *(your Render URL, e.g. `https://trace-backend.onrender.com`)*
3. **Firebase Authorized Domains & Firestore Rules (Spark Free Plan)**:
   - Open **Firebase Console → Authentication → Settings → Authorized domains** and add your `*.vercel.app` domain.
   - Deploy [firestore.rules](file:///c:/Users/MARS/OneDrive/Desktop/Gen%20AI%20Hack3/firestore.rules) via `firebase deploy --only firestore:rules` (or paste into **Firebase Console → Firestore Database → Rules → Publish**).

For the full hackathon submission pack (architecture diagram, agent responsibilities, and 3–5 minute demo script), see [docs/HACKATHON_DELIVERABLES.md](docs/HACKATHON_DELIVERABLES.md).
