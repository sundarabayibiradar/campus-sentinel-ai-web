# Campus Sentinel AI — Security Specification

## Data Invariants
1. A non-admin user cannot assign themselves `admin` or `staff` privileges on profile creation or update.
2. User `email` PII is accessible only to the owning user or a verified administrator.
3. Every report created via client SDK must set `reportedBy == request.auth.uid`, `status == 'Submitted'`, and `createdAt == request.time`.
4. Maintenance staff can update progress on reports assigned to them, but cannot unilaterally mark a report `Verified & Resolved` or override admin priority settings.
5. Activity logs are append-only (`update` and `delete` denied to all clients).
6. All document IDs match `^[a-zA-Z0-9_\-]+$` and all strings/maps enforce explicit size limits.
7. Every admin privilege check using `request.auth.token.email` requires `request.auth.token.email_verified == true`.
8. Every newly created report must include valid `campusId`, `locationName`, `latitude` (`-90..90`), `longitude` (`-180..180`), and server-assigned `createdAt`.
9. Only verified administrators can create, update, or delete `/campusConfig/{configId}` and `/campusLandmarks/{landmarkId}` records; landmark types are enum-restricted (including `Road / Pathway`) and optional `outline` polygons are bounded to 3–40 valid `{lat, lng}` points.

## Adversarial Test Cases ("Dirty Dozen+")
1. Student tries to create `/users/{uid}` with `role: "admin"` → DENIED.
2. Student tries to update `/users/{uid}` with `role: "staff"` → DENIED.
3. Authenticated non-owner tries `get` on `/users/{otherUid}` → DENIED.
4. Unverified email matching bootstrapped admin email tries admin action → DENIED.
5. Student tries to create `/reports/bad!id` containing invalid characters → DENIED.
6. Student tries to create `/reports/{id}` with `reportedBy` set to another UID → DENIED.
7. Student tries to create `/reports/{id}` with `status: "Verified & Resolved"` (state shortcut) → DENIED.
8. Student tries to create `/reports/{id}` with extra ghost field `isVerified: true` → DENIED.
9. Staff tries to mark `/reports/{id}` as `Verified & Resolved` directly → DENIED.
10. Unassigned user tries to update `/assignments/{id}` status → DENIED.
11. User tries to update or delete an entry in `/activityLogs/{id}` → DENIED.
12. Student tries to `list` all `/reports` without matching `reportedBy == request.auth.uid` → DENIED.
13. Student tries to create `/campusLandmarks/{id}` or modify `/campusConfig/default` → DENIED.
14. Student tries to create `/reports/{id}` missing `campusId` or with out-of-range coordinates (`latitude: 999`) → DENIED.
15. Admin tries to save `/campusLandmarks/{id}` with an `outline` array of fewer than 3 or more than 40 vertices, or invalid endpoint coordinates → DENIED.

