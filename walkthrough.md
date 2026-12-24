# Security Summary

**Reviewed Files**: 22 (`server.ts`, `Dockerfile`, `.github/workflows/deploy.yml`, `.env.example`, `.gitignore`, `.dockerignore`, `firebase-applet-config.json`, `firestore.rules`, `package.json`, `bun.lock`, `dist/`, `src/`)
**Issues Resolved**: 0

## Scope Reviewed
- GitHub & Cloud Run deployment pipeline: `/.github/workflows/deploy.yml`, `/Dockerfile`, `/.dockerignore`, `/.gitignore`, `/.env.example`
- Backend API & server configuration: `/server.ts`, `/package.json`, `/bun.lock`
- Built frontend bundle & client code: `/dist/`, `/src/lib/firebase.ts`, `/src/views/FrontMapView.tsx`, `/src/views/TechnologyEngineeringView.tsx`
- Database access, schemas & rules: `/firebase-blueprint.json`, `/firestore.rules`, `/src/context/AkrmnaContext.tsx`

## Findings & Follow-Up Status

| Area | Status | What Was Verified or Needs Action |
| --- | --- | --- |
| Private AI Key (`GEMINI_API_KEY`) | **Verified Safe** | Never appears in `src/`, `dist/`, `.env.example`, `Dockerfile`, or the GitHub Pages build job. Loaded strictly server-side from `process.env.GEMINI_API_KEY` in `/server.ts` and passed from GitHub Secrets only in the optional Cloud Run deploy job. |
| Firebase & Git Config Exclusion | **Verified Safe** | `.env*` (except `.env.example`) and `firebase-applet-config.json` are excluded in both `.gitignore` and `.dockerignore`, and no real private credentials exist in `.env.example`. |
| Public Browser Keys in Client Bundle | **Needs Follow-Up** | Only the two expected public browser keys (`VITE_FIREBASE_API_KEY` and `VITE_GOOGLE_MAPS_API_KEY`) are compiled into `dist/`. Restrict both by HTTP referrer (your GitHub Pages URL, `akrmna.com`, and Cloud Run/preview domains) and API scope in Google Cloud Console. |
| Missing GitHub Secrets & Backend URL | **Needs Follow-Up** | In your GitHub repository **Settings → Secrets and variables → Actions**, confirm `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_FIREBASE_*`, `GCP_SA_KEY`, `GCP_PROJECT_ID`, and `VITE_API_BASE_URL` (pointing to Cloud Run) are set. Without `GCP_SA_KEY`/`GCP_PROJECT_ID`, Cloud Run deploy is skipped and GitHub Pages returns `HTTP 405` on `/api/*` POST calls. |
| Dependency Security Audit | **Verified Safe** | `bun audit` checked 539 packages against `bun.lock` with **0 vulnerabilities found**. |

## Safeguards Verified
- **API Keys & Secrets**: `GEMINI_API_KEY` stays strictly server-side in `/server.ts` (`process.env.GEMINI_API_KEY`); server error masking strips `AIza...` keys and `GEMINI_API_KEY` references before replying to callers.
- **Protected Backend Routes**: All data-mutating and AI `/api/*` endpoints verify a signed-in, email-verified Firebase ID token (`requireFirebaseAuth`) and apply per-IP rate limiting (`30 req/min` on AI routes, `60 req/min` on widget payment routes).
- **Safe Client Rendering**: Full scan across `src/` confirmed zero imports of `@google/genai` and zero unsafe execution/HTML sinks (`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`).
- **Database Access Control**: `/firestore.rules` requires verified email sign-in for writes, keeps witness-only confirmations and single-use `karam_claims` receipts atomic, and restricts admin queues to authorized admins.
- **No Raw Credential Files in Workspace**: No `.env` file is present in the project directory; `.env.example` contains placeholders only.

## PoC Verification

### 1. Witness-Only Confirmation & Single-Use Karam Claiming
- **Setup**: User A submits a Service Log naming User B (`fromUid == User A`, `toUid == User B`, `confirmationStatus: 'Pending Confirmation'`), then attempts either to confirm their own submission or write a higher `balanceKaram` directly to `users_private`.
- **Observed Protection**: `/firestore.rules` blocks the creator (`uid != oldP.fromUid`) from creating a `service_votes` record or advancing `confirmationStatus`, and rejects any `users_private` balance increase lacking an atomic paired `karam_claims` receipt whose `amountKaram` matches the `Authenticated` log (after `claimableAfterTs` expires).

### 2. Trial Credit Isolation & Location Hopping Lock
- **Setup**: A newly signed-in account starts with `balanceKaram: 0` and `lockedTrialKaram: 100`, attempts to transfer trial credits P2P, or tries to change Country/City/District/Family Group multiple times in one day to game service availability scores.
- **Observed Protection**: P2P and marketplace transfers deduct strictly from `balanceKaram`, rejecting `lockedTrialKaram` except for treasury fee actions (`CertificateUnlock`, `RoomAdUnlock`, `ScheduleExport`). Location edits set a `29-31 day` server-time `locationCooldownUntil` timestamp that `/firestore.rules` enforces on every subsequent `users_public` update.

### 3. Doctor Verification Queue & Peace Force Anti-Self-Reward
- **Setup**: A standard user attempts to add `'doctor'` to `users_public.roles` or set `verificationStatus: 'Approved'` on a `doctor_profile`, or an elected Peace Force leader attempts to assign/reward a task to their own UID.
- **Observed Protection**: `/firestore.rules` forbids non-admins from setting `'doctor'` in `roles` or approving `doctor_profile`, and rejects `peace_task` creation/reward when `assigneeUid == leaderUid` or `status != 'Reported'`.
