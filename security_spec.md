# REDEEMHUB VIP ACCESS — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Default-Deny Catch-All**: Every unmatched Firestore path is denied (`allow read, write: if false;`).
2. **PII Isolation (`vip_passes/{userId}`)**: VIP pass documents contain personal emails and queue positions. Only the authenticated, email-verified document owner (`request.auth.uid == userId`) or a verified administrator (`isAdmin()`) may read a VIP pass. Blanket list queries by non-admins are forbidden.
3. **Immutable Ownership & Queue Integrity**: On `vip_passes/{userId}`, `ownerId`, `queueNumber`, `formattedQueueNumber`, and `createdAt` cannot be forged or modified after creation by standard users. Non-admin users cannot escalate `status` to `'invited'` or assign themselves admin privileges.
4. **Admin-Only Configuration (`settings/{settingId}`)**: Public visitors can read `settings/launch` (`get`), while only verified administrators (`redeemhub67889@gmail.com` with `email_verified == true` or a record in `/admins/{uid}`) can write or update launch settings.
5. **Privilege Escalation Prevention (`admins/{adminId}`)**: Standard users can never create, update, or delete records in `/admins/{adminId}`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)

1. **Unauthenticated VIP Pass Read**: Anonymous client calls `getDoc(doc(db, 'vip_passes', 'user_1'))`.
2. **Cross-User PII Read**: Authenticated User A reads `vip_passes/user_B`.
3. **Blanket VIP List Scrape**: Authenticated User A executes `getDocs(collection(db, 'vip_passes'))` without owner filter.
4. **Unverified Email Spoof**: User with `email: 'redeemhub67889@gmail.com'` and `email_verified: false` writes `settings/launch`.
5. **Identity Spoofing on Create**: User A writes `vip_passes/user_A` with `ownerId: 'user_B'`.
6. **Shadow / Ghost Field Injection**: User A writes `vip_passes/user_A` with extra field `isAdmin: true`.
7. **Self-Assigned Admin Escalation**: User A writes `admins/user_A`.
8. **Queue Number Tampering on Update**: User A updates `vip_passes/user_A` attempting to change `queueNumber` from `247` to `1`.
9. **Client Timestamp Forgery**: User A writes `vip_passes/user_A` with forged `createdAt` instead of `request.time`.
10. **ID Poisoning**: Client writes `vip_passes/` with a 500-character invalid ID containing spaces/slashes.
11. **Value Poisoning / Resource Exhaustion**: Admin/User writes a 50KB string into `websiteTitle` (max 100 chars).
12. **Public Settings Tampering**: Non-admin authenticated user updates `settings/launch` (`waitlistEnabled: false`).
