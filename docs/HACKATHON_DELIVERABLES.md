# TRACE — Hackathon Deliverables Pack (PromptWars X NI | PS 01)

## 1. Problem Statement
Students on college campuses frequently lose personal belongings such as phones, wallets, ID cards, earbuds, watches, keys, books, and bags. Traditional campus lost-and-found relies on fragmented notice boards, WhatsApp/Telegram groups, and manual searching—making it slow to match lost and found items and risky to verify rightful ownership without exposing sensitive personal details.

## 2. Solution Description
**TRACE — AI Lost & Found Detective** is a multi-agent AI campus recovery platform that automates visual intake, cross-report matching, zero-leak ownership verification, and guided handoff. Users upload item photos to private Supabase Storage, where our Express backend retrieves the image and invokes Google Gemini Vision (`gemini-3.5-flash-lite` with automatic failover) to extract structured visual attributes, matches reports across Cloud Firestore, verifies true ownership using hidden clues, and pauses for human approval before sharing campus handoff details.

## 3. Agent Responsibilities
| Agent | Responsibility | Security Guardrail |
| :--- | :--- | :--- |
| **Agent 1 — Intake & Classification** | Validates report text & uploaded image, retrieves stored image from Supabase, extracts `objectType`, `category`, `primaryColor`, `brandOrModel`, `shapeAndMaterial`, `visibleText`, `patterns`, and `distinctiveFeatures`. | Rejects invalid MIME/magic bytes (>5 MB or non-image); masks sensitive ID numbers; treats user text as untrusted input. |
| **Agent 2 — Intelligent Matching** | Searches Firestore `lostItems`/`foundItems`, broadens search if strict category yields 0 results, scores multimodal text + visual matches with transparent reasons and uncertain points. | Never claims 100% certainty; serves private images only via short-lived 15-minute signed URLs. |
| **Agent 3 — Ownership Verification** | Generates 2–3 targeted questions from `privateItemClues`, evaluates claimant answers against server-side rubrics (`privateVerificationRubrics`), and tracks confirmation. | Secret clues and rubrics never leave the backend (`allow read, write: if false` in `firestore.rules`). |
| **Agent 4 — Notification & Recovery** | Dispatches in-app match/verification alerts, creates `recoveryRecords`, generates a handoff code, and tracks recovery status. | **Human Approval Gate**: Never unlocks handoff details or marks an item `recovered` without explicit human approval. |

## 4. Tools & API Integrations
- **Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`)**: Multimodal image understanding (`ImageContent`), structured JSON outputs (`response_format`), and native function calling (`tools` + `function_call` / `function_result` loop).
- **Firebase Authentication (Spark Free)**: Email/Password user accounts with persistent sessions and server-side ID token verification (`firebase-admin`).
- **Cloud Firestore (Spark Free)**: Stores `users`, `lostItems`, `foundItems`, `privateItemClues`, `potentialMatches`, `verificationRequests`, `privateVerificationRubrics`, `notifications`, `recoveryRecords`, `agentTasks`, and `agentActivityLogs`.
- **Supabase Storage (Free Tier — Private Bucket)**: Permanent private storage (`trace-item-images`) with short-lived signed URLs.

## 5. System Architecture Diagram
```mermaid
flowchart LR
  UI["React + Vite + Tailwind UI"] -->|Firebase Auth ID Token + Multipart Image| API["Express.js Backend (server/)"]
  API -->|Verify ID Token| FBAuth["Firebase Admin Auth"]
  API -->|Upload & Download Image + 15m Signed URL| Supa["Supabase Private Bucket"]
  API -->|Image Bytes + Sanitized Prompt + Tools| Gemini["Gemini API (gemini-3.5-flash-lite)"]
  API -->|Read/Write Metadata & Trace Logs| FS["Cloud Firestore (Spark)"]
  UI -->|Email/Password Login| FBAuth
```

## 6. Environment-Variable Setup Guide
- **Root `.env`** (public frontend config): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_API_BASE_URL`
- **Backend `server/.env`** (private secrets, gitignored): `PORT`, `CLIENT_ORIGIN`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET_NAME`, `FIREBASE_SERVICE_ACCOUNT_PATH` (or `FIREBASE_SERVICE_ACCOUNT_JSON`)

## 7. Free-Only Deployment Checklist (Vercel + Render + Firebase Spark)
1. **GitHub**: Push to `https://github.com/mars-1128/trace-lost-and-found.git` (`.gitignore` excludes `.env`, `server/.env`, and `server/firebase-service-account.json`).
2. **Backend on Render (Free Web Service)**: Connect GitHub repo, deploy using `render.yaml` (`rootDir: server`, Express stays intact), add private env vars (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `CLIENT_ORIGIN`).
3. **Frontend on Vercel (Hobby Free Tier)**: Import the GitHub repo (uses `vercel.json` for React Router SPA rewrites), add public `VITE_FIREBASE_*` vars + `VITE_API_BASE_URL=<render-url>`, and deploy.
4. **Firebase Authorized Domains & Rules (Spark Free)**: Add the `*.vercel.app` domain under **Firebase Console → Authentication → Settings → Authorized domains**, and publish `firestore.rules` under **Firestore Database → Rules** (or `firebase deploy --only firestore:rules`).
5. **Update Render `CLIENT_ORIGIN`**: Ensure `CLIENT_ORIGIN` in Render includes your exact `https://<app>.vercel.app` URL so CORS allows frontend API calls.

## 8. 3-to-5 Minute Demo Video Script
- **0:00–0:45 — Problem & Architecture Intro**: Introduce TRACE (PS 01). Explain why campus notice boards fail and show the Landing Page + 4-Agent privacy-first architecture (Firebase Spark + Supabase Private Storage + Express + Gemini).
- **0:45–1:30 — Authentication & Found Item Upload**: Sign in as Finder, open **Report Found Item**, upload a real item photo, and enter a hidden verification clue. Show the backend uploading to Supabase Private Storage, downloading the image for Gemini Vision, and rendering the extracted `objectType`, `primaryColor`, `brandOrModel`, `patterns`, and `distinctiveFeatures`.
- **1:30–2:30 — Lost Report & Multimodal Matching**: Sign in as Owner, submit a Lost Item report. Open **Potential Matches** to show the side-by-side signed image comparison, confidence score (`%`), matching reasons, and uncertain points.
- **2:30–3:30 — Zero-Leak Verification & Human Approval**: Start Ownership Verification. Highlight that Agent 3's questions do not leak the hidden clue. Submit the correct answer, show Gemini's rubric score, confirm ownership, and demonstrate the **Human Approval Gate** in **Recovery Tracking** generating the `TRC-` handoff code.
- **3:30–4:30 — Live Agent Execution Trace & Replanning**: Open the **Agent Trace Panel**, edit a step in the **Editable Execution Plan**, run a goal, and walk through the live `PLAN → TOOL_CALL → OBSERVATION → RESULT` trace logged to Firestore.
