# Security Specification — AERIX AI QUANTUM

## 1. Data Invariants
1. **Strict Ownership, Admin RBAC & PII Isolation**: `/users/{userId}` stores email addresses, bound `AERIX-XXXX-XXXX` Device IDs, and subscription metadata. Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or a verified Admin (`velmythi@gmail.com` or existing `/admins/{uid}`) may read a user document; only Admin may `list /users`.
2. **No Self-Subscription Privilege Escalation**: On `/users/{userId}` create/update by a normal user, `subscriptionPlan`, `subscriptionStatus`, `subscriptionActivatedAtMs`, `subscriptionExpiresAtMs`, `activatedBy`, and `isSuspended` are locked against owner tampering (`subscriptionPlan == 'none'`, `subscriptionStatus == 'inactive'`, `isSuspended == false` on create; owners may only update `displayName`, `soundEnabled`, `lastLoginAt`, `updatedAt`, or migrate legacy non-`AERIX-` device IDs). Only verified `isAdmin()` may modify subscription status, expiration, or suspension.
3. **Device ID Permanence & Prefix Policy**: `deviceId` MUST strictly match `^AERIX-[A-Z0-9]{4}-[A-Z0-9]{4}$` (never `GOJO-...`). Once bound, owner updates cannot alter an existing `AERIX-...` Device ID.
4. **Master Gate & Immutability for Rounds**: `/users/{userId}/rounds/{roundId}` requires parent `/users/{userId}` existence on create, `resource.data.uid == request.auth.uid` on owner `list` queries, strict field validation (`0 <= digit <= 9`), and disallows `update`.
5. **Subscription Requests Integrity**: Users can create `/subscriptionRequests/{requestId}` only for themselves (`uid == request.auth.uid`) with `status == 'pending'`, `amountInr` paired strictly with `planId` (`1h_129 -> 129`, `1d_259 -> 259`), and `adminNote == ''`, `reviewedBy == ''`. Only `isAdmin()` can update `status`, `adminNote`, and `reviewedBy` or list all requests (`owners` can only list their own `uid` records).
6. **Payment Config Protection**: `/appConfig/payment` (UPI ID / QR scanner URL) is readable by verified signed-in users and writable strictly by `isAdmin()`.

## 2. Adversarial Payloads Blocked (`PERMISSION_DENIED`)
1. Unauthenticated `get /users/userA` or `list /users`.
2. Non-admin `list /users` attempting to scrape user emails and Device IDs.
3. Normal user creating `/users/userA` with `{ subscriptionStatus: 'active', subscriptionExpiresAtMs: 9999999999999 }`.
4. Normal user updating `/users/userA` to grant themselves `subscriptionPlan: '1d_259'`, unsuspend themselves (`isSuspended: false`), or inject `{ isAdmin: true }`.
5. Unverified Email Spoof (`email: 'velmythi@gmail.com'`, `email_verified: false`) attempting admin read/write.
6. Client submitting legacy `deviceId: "GOJO-1234-5678"` or malformed Device ID.
7. Normal user creating `/subscriptionRequests/req1` with `status: 'approved'` or `amountInr: 1`.
8. User A attempting to `list /subscriptionRequests` without `uid == userA` or `get` User B's request.
9. Normal user attempting to write `/appConfig/payment` with their own UPI ID.
10. Normal user writing `/admins/{uid}` to promote themselves.
11. Out-of-range `predNum` / `actualNum` or forged client `createdAt` / `updatedAt` != `request.time`.
12. Over-sized string injection / ID poisoning in document IDs (`> 128` chars or `/..`).
