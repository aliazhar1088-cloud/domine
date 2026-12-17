# Secondary Database Security Specification

## 1. Data Invariants
1. Only authenticated, email-verified administrators (`request.auth.token.email_verified == true` and matching bootstrapped admin email or `/admins/{uid}`) may read, list, create, update, or delete records in any data collection.
2. Document IDs across all collections must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
3. Every write must provide exact required keys (`hasAll` + `hasOnly`) with bounded string sizes and server-verified `updatedAt == request.time`.
4. PII fields (`phone`, `admissionNo`, student messages) and administrative settings are never readable by unauthenticated or non-admin callers.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/portal_admissions/1088`.
2. Unauthenticated write on `/portal_settings/main`.
3. Non-admin authenticated user listing `/portal_admissions`.
4. Unverified email (`email_verified: false`) matching admin email attempting read on `/maths_units/unit-1`.
5. Non-admin user creating `/admins/{uid}` to escalate privileges.
6. Oversized document ID (>128 chars) or invalid path characters on `/maths_units/`.
7. Shadow field injection (`{ ...validUnit, isPublic: true }`) on `/maths_units/unit-1`.
8. Oversized notes string (>50,000 chars) on `/english_chapters/ch-1`.
9. Client-spoofed timestamp (`updatedAt` != `request.time`) on `/portal_admissions/1088`.
10. Invalid enum (`audience: "hacked"`) on `/admin_messages/msg-1`.
11. Invalid enum (`status: "bypassed"`) on `/kusruthi_questions/kq-1`.
12. Unlisted collection write attempt on `/arbitrary_collection/doc-1`.
