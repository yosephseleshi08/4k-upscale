# Ridge Command Center — Security Specification

## Data Invariants
1. Every document in `/users/{userId}/checklist/{itemId}`, `/users/{userId}/swipe_notes/{noteId}`, `/users/{userId}/kanban_tasks/{taskId}`, `/users/{userId}/sops/{sopId}`, `/users/{userId}/clients/{clientId}`, and `/users/{userId}/templates/{templateId}` can only be read or written by the authenticated verified user whose `request.auth.uid == userId`.
2. Every document must include an `ownerId` matching `request.auth.uid`, and `ownerId` and `createdAt` are immutable after creation.
3. All IDs (`userId`, `itemId`, `noteId`, `taskId`, `sopId`, `clientId`, `templateId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. All strings and arrays have strict upper bounds (`size()`) to prevent oversized payloads and Denial-of-Wallet writes.
5. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. Ghost / shadow fields are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/u1/checklist/c1` -> PERMISSION_DENIED.
2. Cross-user read/write by `u2` on `/users/u1/clients/cl1` -> PERMISSION_DENIED.
3. Unverified email (`email_verified: false`) writing to `/users/u1/kanban_tasks/t1` -> PERMISSION_DENIED.
4. Identity spoofing (`ownerId: "u2"` while authenticated as `u1`) -> PERMISSION_DENIED.
5. Shadow field injection (`{ ..., isAdmin: true }`) on create or update -> PERMISSION_DENIED.
6. Invalid document ID containing path traversal or >128 chars -> PERMISSION_DENIED.
7. Invalid enum value (`column: "archived"` or `priority: "urgent"`) -> PERMISSION_DENIED.
8. Oversized string (>450KB image or >8000 char text) -> PERMISSION_DENIED.
9. Client-forged `createdAt` or `updatedAt` timestamp != `request.time` -> PERMISSION_DENIED.
10. Mutating immutable `createdAt` or `ownerId` during `update` -> PERMISSION_DENIED.
11. Unbounded `tags` array (>10 elements) or `steps` array (>40 elements) -> PERMISSION_DENIED.
12. Non-string element inside `tags` array or invalid map shape inside `steps` -> PERMISSION_DENIED.
