# Security Specification (`security_spec.md`) — স্ক্যাম চেক (Scam Check)

## 1. Data Invariants & Collection Architecture
1. **Global Default-Deny Catch-All**: `match /{document=**} { allow read, write: if false; }` is the first block inside `match /databases/{database}/documents`.
2. **Real User & Moderator Identity**:
   - `signedIn()`: `request.auth != null`
   - `isRealUser()`: `signedIn() && request.auth.token.firebase.sign_in_provider != 'anonymous' && request.auth.token.email_verified == true`
   - `isMod()`: `isRealUser() && (exists(/databases/$(database)/documents/moderators/$(request.auth.uid)) || request.auth.token.email == 'anwarPk456@gmail.com')`
3. **`/moderators/{uid}`**:
   - `allow get`: only `signedIn() && request.auth.uid == uid`
   - `allow list, create, update, delete`: `false`
4. **`/users/{uid}` & Subcollection `/users/{uid}/checks/{cid}`**:
   - `/users/{uid}` allows `onlyKeys(['displayName', 'createdAt'])` with `displayName.size() <= 60` and `createdAt == request.time`.
   - `/users/{uid}/checks/{cid}` stores only `['mode', 'verdict', 'riskScore', 'createdAt']` (never raw message text), enforces Master Gate parent existence `exists(/databases/$(database)/documents/users/$(uid))`, and restricts read/create strictly to `request.auth.uid == uid`.
5. **Split Private/Public Report Architecture (`/reportSubmissions/{rid}` vs `/publicReports/{rid}`)**:
   - `/reportSubmissions/{rid}` enforces deterministic composite ID `rid == request.auth.uid + '_' + request.resource.data.identifierHash` to prevent duplicate spam submissions by the same user against the same identifier.
   - Enforces `status == 'pending'`, `description.size() >= 30 && <= 2000`, `evidence is list && evidence.size() >= 1 && evidence.size() <= 3`, and `createdAt == request.time`.
   - `/publicReports/{rid}` strips `reporterId` so the reporter's identity is never publicly exposed, allows public read, and restricts writes strictly to `isMod()`.
6. **`/disputes/{did}`**:
   - Requires `exists(/databases/$(database)/documents/publicReports/$(request.resource.data.reportId))`, `status == 'open'`, `statement.size() >= 20 && <= 2000`, and `responderContact.size() <= 200`. Read and update restricted to `isMod()`.
7. **`/trustProfiles/{pid}`, `/verifiedBadges/{pid}`, & `/shareLinks/{token}`**:
   - `/trustProfiles/{pid}` starts in `status == 'draft'`, owned by `investeeId == request.auth.uid`. Owner can update `['headline', 'businessName', 'status', 'docs']` only when current status is `draft` or `rejected` and target status is `draft` or `in_review`. Only `isMod()` can set `status` to `verified` or `rejected`.
   - `/verifiedBadges/{pid}` allows `get: if true`, `list: if false` (preventing directory scraping), and `write: if isMod()`.
   - `/shareLinks/{token}` allows `get` only if `resource.data.expiresAt > request.time` or owner, and `list`/`create`/`delete` only for `investeeId == request.auth.uid`.

8. **`/callerTags/{tagId}`**:
   - Keyed strictly by `tagId == phoneHash` (64-char SHA-256 hex hash of normalized E.164 phone number). Stores zero NID, biometric, or raw unmasked phone fields (`onlyKeys(['phoneHash', 'phoneMasked', 'callerName', 'tagType', 'businessNote', 'submitterId', 'status', 'createdAt'])`).
   - `allow get`: permits O(1) lookup of an incoming call's `phoneHash` when `existing().status == 'active'`.
   - `allow list`: restricted strictly to `isMod()` or `signedIn() && existing().submitterId == request.auth.uid` so bulk directory scraping is impossible.
   - `allow create` / `allow update`: strictly restricted to `isRealUser() && incoming().submitterId == request.auth.uid` with server timestamp `createdAt == request.time`.

## 2. The "Dirty Dozen" Payloads
1. **Anonymous User Creating Profile or Report**: `sign_in_provider == 'anonymous'` attempting `create` on `/users/u1` or `/reportSubmissions/u1_hash`.
2. **Duplicate / Spoofed Submission ID**: `u1` attempting to create `/reportSubmissions/random_id` where `rid != request.auth.uid + '_' + identifierHash`.
3. **Short Description Bypass**: Creating `/reportSubmissions/u1_hash` with `description.size() < 30`.
4. **Evidence Array Overflow**: Creating `/reportSubmissions/u1_hash` with `evidence.size() > 3` or non-string first element.
5. **Shadow Field Injection on `/users/{uid}/checks/{cid}`**: Attempting to store `rawText` alongside `['mode', 'verdict', 'riskScore', 'createdAt']`.
6. **Non-Moderator Writing `/publicReports/{rid}`**: Regular user attempting to publish directly to `/publicReports/rep1`.
7. **Orphaned Dispute Creation**: Creating `/disputes/d1` referencing a `reportId` that does not exist in `/publicReports`.
8. **Self-Verification on `/trustProfiles/{pid}`**: Investee attempting to update `status` directly to `'verified'`.
9. **Terminal State Edit on `/trustProfiles/{pid}`**: Investee attempting to edit `businessName` or `docs` while `resource.data.status == 'verified'` or `'in_review'`.
10. **Scraping `/verifiedBadges`**: Client executing a `list` query on `/verifiedBadges`.
11. **Expired `/shareLinks/{token}` Access**: Non-owner attempting `get` on `/shareLinks/tok1` when `resource.data.expiresAt <= request.time`.
12. **Timestamp Forgery**: Client passing a forged `createdAt != request.time` on `/reportSubmissions` or `/disputes`.
13. **Bulk Scraping `/callerTags` or Spoofing Submitter**: Unauthenticated/non-mod user executing `list` on `/callerTags`, or creating `/callerTags/{tagId}` with `submitterId != request.auth.uid`.
