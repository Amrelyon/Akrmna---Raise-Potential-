# Security Summary

## Scope Reviewed
- Backend API & server configuration: `/server.ts`, `/.env.example`, `/.gitignore`, `/package.json`
- Database access, schemas & rules: `/firebase-blueprint.json`, `/firestore.rules`, `/src/lib/firebase.ts`, `/src/context/AkrmnaContext.tsx`
- Anti-cheat, matching & escrow UI flows: `/src/lib/serviceMatcher.ts`, `/src/components/ProfileModal.tsx`, `/src/views/NetworkingView.tsx`, `/src/views/BankEconomyView.tsx`, `/src/views/HealthView.tsx`, `/src/views/PeaceGovernanceView.tsx`, `/src/views/AdminPanelView.tsx`
- Client rendering & external links: `/src/components/MediaBlock.tsx`, `/src/views/AssociationsView.tsx`, `/src/views/EducationView.tsx`

## Findings & Resolution Status

| Area | Status | What Was Verified or Fixed |
| --- | --- | --- |
| AI & Widget Endpoint Rate Limiting | **Fixed** | Added sliding-window per-IP rate limiting in `/server.ts` (`30 req/min` on AI routes, `60 req/min` on widget payment endpoints) and masked internal error messages so sensitive configuration details are never returned to callers. |
| Self-Minting, Self-Confirmation & Infinite Karam Claiming | **Fixed** | Removed all instant pre-confirmation client balance credits; enforced witness-only voting in both UI and `/firestore.rules` (`uid != fromUid`, locked terminal states); required atomic single-use `karam_claims` receipts coupled with `users_private` balance increments so payouts cannot be fabricated or double-claimed. |
| Sybil Rings, Trial Credit Drainage & Location Hopping | **Fixed** | Separated signup welcome balance into `lockedTrialKaram` (restricted strictly to platform fee types like `CertificateUnlock`, `RoomAdUnlock`, and `ScheduleExport`; `0 K` spendable starting balance) until Admin graduates the account; added `30-day` server-timestamped location cooldown (`locationCooldownUntil`); added `24h` daily hour caps (`12h`), repeat-pair detection, new-account witness escalation, fake-family/small-entity quorum escalation, and `24h` escrow holds on high-value/flagged logs. |
| Doctor Certification & Peace Force Self-Reward Exploits | **Fixed** | Replaced instant self-grant doctor toggle in `/src/views/HealthView.tsx` with Admin-verified medical license queue (`verificationStatus: 'Pending'`) enforced by `/firestore.rules`; prevented Peace Force leaders from self-approving applications, assigning rewardable tasks to themselves, or rewarding un-reported tasks in `/src/views/PeaceGovernanceView.tsx`. |
| External User-Submitted URLs | **Fixed** | Added `sanitizeHttpUrl` checks across user-supplied links (profile links, doctor registry documents, project study links, and debate evidence links) so unsafe schemes cannot render as clickable anchors. |
| Secrets & Public GitHub Template | **Fixed** | `GEMINI_API_KEY` stays strictly server-side in `/server.ts` and excluded from client bundles; `.env.example` contains placeholders only and `.gitignore` excludes `.env*`. |
| Domain & Key Referrer Restrictions | **Needs Follow-Up** | Before opening the live public site at `akrmna.com`, add `akrmna.com` and `www.akrmna.com` to Firebase Authentication Authorized Domains and restrict `VITE_GOOGLE_MAPS_API_KEY` and the public Firebase browser API key by HTTP referrer in Google Cloud Console. |

## Safeguards Verified
- **Guest & Admin Access Control**: `/firestore.rules` requires verified email sign-in (`request.auth.token.email_verified == true`) for all writes, keeps guest browsing read-only, and restricts Admin queues (doctor license approvals, trial credit graduation, dispute settlement, config) strictly to authorized admins.
- **No Raw HTML/Script Execution Sinks**: Static scan confirmed zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `window.open`.
- **Safe Embedded Frames**: External video embeds use restricted `sandbox` attributes and `rel="noopener noreferrer"` on outbound anchors.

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
