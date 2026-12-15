# Akrmna Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **PII Isolation**: `users_private/{userId}` (email, Karam balance, obligations, certificates, mastery hours, course enrollments, saved health guides, wealth successors) is readable and writable ONLY by the owning verified user (`request.auth.uid == userId`) or bootstrapped Admin (`amrelyon@gmail.com` with `email_verified == true`) / `admins/{uid}`.
2. **Identity Integrity**: On creation or self-update of `users_public/{userId}`, `uid` MUST match `request.auth.uid`, `roles` cannot include `'admin'` for non-admins, and `isBlocked` / `isVerified` cannot be self-elevated by non-admins.
3. **ID Poisoning Prevention**: Every single-document `get`, `create`, `update`, `delete` validates `isValidId(docId)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
4. **Ledger Immutability**: `ledger/{txId}` records cannot be arbitrarily altered or deleted by regular users after creation (`fromUid == request.auth.uid` on create, `allow update, delete: if isAdmin()`).
5. **Map Pin Ownership**: Only the pin `ownerUid` or Admin can re-pin or delete a `map_pins/{pinId}` document; emergency pins can transition `active -> responded` only by verified responders recording their own `respondedByUid` and `respondedByRole`.
6. **Admin & Delegation Gate**: Only `amrelyon@gmail.com` (`email_verified == true`) or an active `admins/{uid}` delegate can modify `platform_config`, delete mock data, or block users.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `users_private/UIN-1`. -> DENIED.
2. Authenticated non-owner (`uid_b`) reading `users_private/uid_a`. -> DENIED.
3. Non-owner attempting `users_public/uid_a` update with `isBlocked: false` or `isVerified: true`. -> DENIED.
4. Spoofed admin email `amrelyon@gmail.com` with `email_verified: false`. -> DENIED.
5. Shadow field injection (`ghostField: true`) on `users_public` create. -> DENIED.
6.oversized 2KB document ID on `map_pins`. -> DENIED.
7. Oversized `title` (`> 240` chars) on `platform_records`. -> DENIED.
8. Non-owner trying to re-pin (`update`) someone else's `map_pins/{pinId}`. -> DENIED.
9. User forging `fromUid` on `ledger/{txId}` creation. -> DENIED.
10. Regular user attempting to update/tamper with a finalized `ledger/{txId}`. -> DENIED.
11. Regular user writing to `platform_config/exchange`. -> DENIED.
12. Regular user adding themselves to `admins/{uid}`. -> DENIED.
