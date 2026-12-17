# Akrmna Security Specification (Payload-First TDD — Hardened Option 2)

## 1. Data Invariants
1. **PII Isolation**: `users_private/{userId}` is readable and writable ONLY by the owning verified user (`request.auth.uid == userId`) or bootstrapped Admin (`amrelyon@gmail.com` with `email_verified == true`) / `admins/{uid}`.
2. **Non-Transferable Starter Credit & Zero Arbitrary Balance Inflation**:
   - New accounts start with `balanceKaram == 0` and `lockedTrialKaram == 100` (spendable only on internal platform fees, never transferable).
   - Owners can decrease `balanceKaram` (spending/escrow), NEVER increase `balanceKaram` or `lockedTrialKaram` unless an atomic one-time `karam_claims/{claimId}` document verifies an `Authenticated` recognition log, `Completed` / `SettledReleaseBuyer` / `SettledRefundSeller` P2P deal, `FulfillmentConfirmed` engineering order, `Rewarded` Peace Force task, or incoming `ledger` transfer targeting `request.auth.uid`.
3. **Privileged Role Gate & 30-Day Location Cooldown**:
   - Non-admins cannot self-assign `'doctor'` or `'admin'` on `users_public/{userId}`, nor self-modify `isVerified`, `isBlocked`, or `createdAt`.
   - Non-admins changing `country`, `city`, `district`, or `familyGroup` trigger a server-verified 30-day `locationCooldownUntil` timestamp lock (`request.time + 30d`).
4. **Strict Domain-Partitioned `platform_records` Updates (No Blank `payload` Overwrites)**:
   - `recognition_record` creation validates `fromUid == request.auth.uid`, `fromUid != toUid`, `0.5 <= workHours <= 12`, `1 <= appreciationScore <= 10`, `1 <= availabilityScore <= 10`, formula cap `karamGenerated <= (workHours * appreciationScore) / availabilityScore + 0.02`, and zero pre-filled votes.
   - `recognition_record` confirmation votes are restricted to tagged voters (`request.auth.uid in taggedConfirmationIds && request.auth.uid != fromUid`) while `confirmationStatus == 'Pending Confirmation'`, with terminal state locking on `'Authenticated'` and `'Denied'`.
   - `peace_task` creation forbids `assigneeUid == leaderUid`; rewarding (`Reported -> Rewarded`) requires `leaderUid == request.auth.uid && assigneeUid != request.auth.uid` (or `isAdmin()`) and enforces `rewardKaram <= 120`.
   - `p2p_exchange`, `engineering_order`, and `doctor_profile` restrict state transitions strictly to authorized participants and Admin.
5. **Atomic Ledger Spending**:
   - Outgoing `ledger/{txId}` creation requires `fromUid == request.auth.uid`, forbids regular users from minting `ForcesReward` or `P2PDisputeSettle`, and verifies atomic deduction from `users_private/{uid}.balanceKaram` via `getAfter()`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `users_private/UIN-1`. -> DENIED.
2. Authenticated non-owner (`uid_b`) reading `users_private/uid_a`. -> DENIED.
3. Account owner updating `users_private/{uid}` with `balanceKaram: 999999` without an atomic verified `karam_claims/{claimId}`. -> DENIED.
4. New account creating `users_private/{uid}` with spendable `balanceKaram: 100`. -> DENIED (`balanceKaram` must be `0`, `lockedTrialKaram: 100`).
5. Replaying the same `claim_recognition_rec1_uid` claim twice. -> DENIED (`!exists` check fails).
6. User adding `'doctor'` or `'admin'` to `users_public/{uid}.roles`. -> DENIED.
7. User changing `district` or `familyGroup` a second time within 30 days. -> DENIED (`request.time < locationCooldownUntil`).
8. Non-owner overwriting `platform_records/{recId}.payload` to force `confirmationStatus: 'Authenticated'`. -> DENIED.
9. Submitter voting `'confirm'` on their own `recognition_record`. -> DENIED (`fromUid != request.auth.uid`).
10. Regular user creating a `recognition_record` with `karamGenerated: 500` or `fromUid == toUid`. -> DENIED.
11. Peace Force member calling `ForcesReward` or setting `status: 'Rewarded'` on their own `peace_task`. -> DENIED.
12. User creating an outgoing `ledger/{txId}` transfer without atomically deducting `users_private.balanceKaram`. -> DENIED.
