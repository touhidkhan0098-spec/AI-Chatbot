# CloseDesk Security Specification

## Data Invariants
1. Every document across `workspaces`, `products`, `conversations`, `messages`, `orders`, and `channels` must carry an `ownerId` strictly equal to `request.auth.uid` on create and immutable on update.
2. Every write requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. Every single-document path ID must pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, length 1–128).
4. Messages under `/conversations/{conversationId}/messages/{messageId}` require the parent conversation to exist and belong to `request.auth.uid` (Master Gate).
5. All `list` rules enforce `resource.data.ownerId == request.auth.uid` (no blanket signed-in reads).
6. All `createdAt` and `updatedAt` timestamps must match `request.time`.
7. Orders enforce terminal state locking once `status` reaches `shipped` or `cancelled`.
8. No secret API keys or Meta access tokens are stored in Firestore.

## Dirty Dozen Adversarial Payloads
1. Cross-tenant read on `/conversations/{otherId}` (different `ownerId`) -> `PERMISSION_DENIED`.
2. Unverified email write to `/products/{id}` -> `PERMISSION_DENIED`.
3. Spoofed `ownerId` on `/orders/{id}` create -> `PERMISSION_DENIED`.
4. Shadow ghost field (`isVerified: true`) added during `/products/{id}` create -> `PERMISSION_DENIED`.
5. Shadow ghost field during `/workspaces/{uid}` update -> `PERMISSION_DENIED`.
6. Client-forged `createdAt` timestamp on `/conversations/{id}` -> `PERMISSION_DENIED`.
7. Mutating `ownerId` or `createdAt` during `/products/{id}` update -> `PERMISSION_DENIED`.
8. Poisoned 2KB document ID (`a`.repeat(2000)) on `/orders/{id}` -> `PERMISSION_DENIED`.
9. Updating a `shipped` or `cancelled` order -> `PERMISSION_DENIED`.
10. Creating a message under a non-existent or foreign `conversationId` -> `PERMISSION_DENIED`.
11. Negative `price` or `maxDiscountPercent > 50` on `/products` or `/workspaces` -> `PERMISSION_DENIED`.
12. Blanket `list` query without filtering by `ownerId` -> `PERMISSION_DENIED`.
