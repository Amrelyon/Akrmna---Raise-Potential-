# Security Summary

## Scope Reviewed
- Backend API & server configuration: `/server.ts`, `/.env.example`, `/.gitignore`, `/package.json`
- Database access & rules: `/firestore.rules`, `/src/lib/firebase.ts`, `/src/context/AkrmnaContext.tsx`
- Client rendering & external links: `/src/components/MediaBlock.tsx`, `/src/components/ProfileModal.tsx`, `/src/views/AssociationsView.tsx`, `/src/views/EducationView.tsx`, `/src/views/FrontMapView.tsx`

## Findings & Resolution Status

| Area | Status | What Was Verified or Fixed |
| --- | --- | --- |
| AI & Widget Endpoint Rate Limiting | **Fixed** | Added sliding-window per-IP rate limiting in `/server.ts` (`30 req/min` on AI routes, `60 req/min` on security validation and widget payment endpoints) and masked internal error messages so sensitive configuration details are never returned to callers. |
| External User-Submitted URLs | **Fixed** | Added `sanitizeHttpUrl` checks across remaining user-supplied links (`socialLinks` in `/src/components/ProfileModal.tsx`, project investment video/study links in `/src/views/AssociationsView.tsx`, and debate proof links in `/src/views/EducationView.tsx`) so non-HTTP/HTTPS links (such as `javascript:` or `data:`) cannot render as clickable anchors. |
| Secrets & Public GitHub Template | **Fixed** | Updated `/.env.example` with empty placeholder definitions for `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `APP_URL`, and `PORT`. Confirmed `.gitignore` excludes `.env*` while keeping `.env.example`, and verified `GEMINI_API_KEY` is used strictly server-side in `/server.ts` and never imported by client code. |
| Dependency Security Audit | **Passed** | Audited all 485 installed packages with `bun audit`; zero known vulnerabilities reported. |
| Domain & Key Referrer Restrictions | **Needs Follow-Up** | Before opening the live public site at `akrmna.com`, add `akrmna.com` and `www.akrmna.com` to Firebase Authentication Authorized Domains, restrict `VITE_GOOGLE_MAPS_API_KEY` and the public Firebase browser API key by HTTP referrer in Google Cloud Console, and confirm `firestore.rules` is deployed. |

## Safeguards Verified
- **Guest & Admin Access Control**: `/firestore.rules` restricts writes to verified email accounts (`request.auth.token.email_verified == true`), restricts admin collections (`admins`, `reports` triage, `platform_config/admin_private`) strictly to the verified admin email, and keeps guest browsing read-only.
- **No Raw HTML/Script Execution Sinks**: Static scan across `src/` confirmed zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `window.open`.
- **Safe Embedded Frames**: External video frames in `/src/components/MediaBlock.tsx` use restricted `sandbox` attributes and `rel="noopener noreferrer"` on outbound links.

## PoC Verification

### 1. Public AI Endpoint Rate-Limit Protection
- **Setup**: Send rapid `POST` requests from one client IP to `/api/gemini/quiz`, `/api/gemini/synonyms`, `/api/aol/orchestrate`, or `/api/aol/developer-assistant`.
- **Observed Protection**: `/server.ts` enforces `aiRateLimiter` (`30` requests per `60,000 ms` per IP behind `trust proxy`). The 31st request within one minute returns HTTP `429` JSON `{ "error": "Too many AI requests. Please wait a moment and try again." }`, preventing unbounded quota exhaustion against `GEMINI_API_KEY`.

### 2. Non-HTTP/HTTPS Link Rejection in User Profiles, Associations, and Education
- **Setup**: Supply a non-web protocol string (such as `javascript:alert(1)`) in a profile social link, association project financial study URL, or lesson debate proof link.
- **Observed Protection**: `sanitizeHttpUrl` parses the string with `new URL(...)` and only allows `http:` or `https:` (or same-origin `/` paths). Invalid schemes return `undefined`, so no clickable `<a>` element is rendered.

### 3. Guest Write Blocking in Cloud Firestore
- **Setup**: Attempt to create or modify records in `map_pins`, `platform_records`, `users_private`, or `ledger` without an email-verified Google sign-in session.
- **Observed Protection**: Every mutation rule in `/firestore.rules` requires `isVerified()` (`request.auth != null && request.auth.token.email_verified == true`) and owner/admin checks, rejecting unauthenticated guest writes at the database layer.
