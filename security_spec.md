# BuildOS Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Authenticated & Verified Writes**: Every client write (`create`, `update`, `delete`) requires `request.auth != null` AND `request.auth.token.email_verified == true`.
2. **PII Isolation (`/users/{userId}`)**: User profile records contain PII (`email`, `name`, `studioName`). Only the owning user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`) may `get`, `create`, or `update` their profile. Blanket `list` is forbidden to non-admins. Users cannot self-assign system admin privileges.
3. **Project Master Gate (`/projects/{projectId}`)**: A project document is the authoritative access gate for all project subcollections (`models`, `threads`, `changeRequests`, `portalUpdates`, `clashNotes`, `estimation`, `revisions`, `blueprints`, `presence`, `invites`, `shareLinks`).
   - `ownerId` is immutable after creation and must equal `request.auth.uid` on `create`.
   - `memberIds` is strictly bounded (`size() >= 1 && size() <= 20`) and must include `request.auth.uid` on `create`.
   - Single-doc reads (`get`) and queries (`list`) enforce `resource.data.ownerId == request.auth.uid || request.auth.uid in resource.data.memberIds || isAdmin()`.
   - Joining via invite (`lastJoinedInviteId`) requires verified email matching an invite inside `/projects/$(projectId)/invites/$(lastJoinedInviteId)` already claimed by `request.auth.uid`.
4. **Subcollection Relational Sync**: Every write or read on a project subcollection performs a `get()` against `/projects/$(projectId)` to confirm active membership or ownership, ensuring immediate access revocation if a member is removed.
5. **Email Invitations & CollectionGroup Isolation**:
   - Invitee reads/updates on `/invites/{inviteId}` (both direct and `collectionGroup`) require `request.auth.token.email_verified == true` and `resource.data.email == request.auth.token.email.lower()`.
   - Claim updates can only mutate `['status', 'claimedByUid', 'updatedAt']` transitioning `status` from `'pending'` to `'accepted'` with `claimedByUid == request.auth.uid`.
6. **External Client Share Links (`/projects/{projectId}/shareLinks/{tokenId}`)**:
   - Non-members may only `get` a specific unguessable `tokenId` document if `existing().active == true` (containing zero PII). Blanket `list` is strictly limited to active project members and admins.
7. **Live Presence (`/projects/{projectId}/presence/{presenceUid}`)**:
   - Only project members may read presence; members may only create/update their own document where `presenceUid == request.auth.uid` and `incoming().uid == request.auth.uid`.
8. **Immutable Audit & Temporal Integrity**:
   - `createdAt`, `ownerId`, `authorUid`, and `projectId` are immutable on `update`.
   - `createdAt == request.time` on `create`; `updatedAt == request.time` on both `create` and `update`.
9. **Terminal State Locking & Bounds**:
   - `changeRequests` with `status == 'Implemented'` or `status == 'Rejected'` cannot be mutated by non-admin members.
   - `portalUpdates` with `status == 'approved'` cannot be reverted by non-admin members.
   - Every document ID path parameter passes `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `size() <= 128`); all strings and lists enforce explicit bounds.

---

## 2. The "Dirty Dozen" Adversarial Test Payloads (Expected: `PERMISSION_DENIED`)

1. **Unverified Email Spoof (Admin Email, `email_verified: false`)**
   - Actor: `{ uid: 'attacker1', token: { email: 'kishorekumar_v@cmr.edu.in', email_verified: false } }`
   - Action: `setDoc(doc(db, 'projects/PRJ-999'), { ...validProject })`
   - Expected: `PERMISSION_DENIED`.

2. **Identity Spoofing on User Profile Creation**
   - Actor: `{ uid: 'userA', token: { email: 'a@studio.com', email_verified: true } }`
   - Action: `setDoc(doc(db, 'users/userB'), { uid: 'userB', email: 'b@studio.com', ... })`
   - Expected: `PERMISSION_DENIED`.

3. **PII Blanket List Scraping**
   - Actor: `{ uid: 'userA', token: { email: 'a@studio.com', email_verified: true } }`
   - Action: `getDocs(collection(db, 'users'))`
   - Expected: `PERMISSION_DENIED`.

4. **Shadow / Ghost Field Injection on Estimation / Project Create**
   - Actor: `'userA'`
   - Action: `setDoc(doc(db, 'projects/PRJ-101/estimation/state'), { ...validEst, secretOverride: true })`
   - Expected: `PERMISSION_DENIED`.

5. **Owner Hijack via Invite Join Action**
   - Actor: Invited collaborator `'userB'` joining via `lastJoinedInviteId`
   - Action: `updateDoc(doc(db, 'projects/PRJ-101'), { memberIds: ['userB'], ownerId: 'userB', lastJoinedInviteId: 'INV-1', updatedAt: serverTimestamp() })`
   - Expected: `PERMISSION_DENIED` (`ownerId` immutable + `affectedKeys().hasOnly(['memberIds', 'lastJoinedInviteId', 'updatedAt'])` + `memberIds.hasAll(existing().memberIds)`).

6. **Cross-User Presence Spoofing**
   - Actor: Project member `'userA'`
   - Action: `setDoc(doc(db, 'projects/PRJ-101/presence/userB'), { uid: 'userB', ... })`
   - Expected: `PERMISSION_DENIED` (`isOwner(presenceUid)`).

7. **Unverified Invite Claiming Spoof**
   - Actor: `{ uid: 'attacker', token: { email: 'invited@firm.com', email_verified: false } }`
   - Action: `updateDoc(doc(db, 'projects/PRJ-101/invites/INV-1'), { status: 'accepted', claimedByUid: 'attacker', updatedAt: serverTimestamp() })`
   - Expected: `PERMISSION_DENIED` (`isVerifiedUser()` enforces `email_verified == true`).

8. **ShareLink Collection Scraping by Non-Member**
   - Actor: `'outsider'`
   - Action: `getDocs(collection(db, 'projects/PRJ-101/shareLinks'))`
   - Expected: `PERMISSION_DENIED` (`allow list` requires `isProjectMember(projectId)`).

9. **Orphaned Blueprint Metadata Write (Non-Existent Parent Project)**
   - Actor: `'userA'`
   - Action: `setDoc(doc(db, 'projects/NONEXISTENT/blueprints/BP-1'), { ...validBlueprint })`
   - Expected: `PERMISSION_DENIED` (`isProjectMember` parent lookup fails).

10. **Terminal State Mutation on Change Request (`Implemented` -> `Draft`)**
    - Actor: `'userA'` (non-admin project member)
    - Action: `updateDoc(doc(db, 'projects/PRJ-101/changeRequests/CR-1'), { status: 'Draft', updatedAt: serverTimestamp() })`
    - Expected: `PERMISSION_DENIED`.

11. **Array Bounds Exhaustion on `deletedBoqIds` (> 80) or `memberIds` (> 20)**
    - Actor: `'userA'`
    - Action: `updateDoc(doc(db, 'projects/PRJ-101'), { memberIds: Array(25), updatedAt: serverTimestamp() })`
    - Expected: `PERMISSION_DENIED`.

12. **Client-Delegated Unfiltered Project / Invite List Query**
    - Actor: `'outsider'`
    - Action: `getDocs(collectionGroup(db, 'invites'))` without matching `email == token.email.lower()`
    - Expected: `PERMISSION_DENIED`.
