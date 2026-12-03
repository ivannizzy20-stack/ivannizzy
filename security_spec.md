# Security Specification — Oficina auto Scanner

## 1. Data Invariants
1. **Admin-Only Catalog Authority**: Only verified administrators (`isAdmin()`) can create or delete `/products/{productId}`, or modify price, name, SKU, description, or image.
2. **Atomic Checkout Stock Deduction**: Verified customers may decrement `stock` on `/products/{productId}` ONLY when simultaneously creating an owned `/orders/{orderId}` document in the same atomic batch (`existsAfter` + `getAfter` verification).
3. **Zero Self-Assigned Privilege**: New `/users/{userId}` documents created by users MUST specify `role == 'customer'`; users can never modify `role`, `uid`, or `createdAt`, nor write to `/admins/{adminId}`.
4. **Strict PII Isolation**: `/users/{userId}` and `/orders/{orderId}` (containing CPF/CNPJ, phone, email, address) are strictly readable and listable ONLY by the owning UID (`request.auth.uid`) or a verified admin.
5. **No Raw Payment Data**: Orders store only `paymentMethod` and masked `paymentSummary`; raw card numbers and CVVs are never persisted.
6. **State Machine & Temporal Integrity**: All orders start at `status == 'pending'`, with `createdAt == request.time` and `updatedAt == request.time`. Customers may only transition their own `pending` order to `cancelled`; terminal states (`delivered`, `cancelled`) cannot be modified by customers.
7. **Master Gate Order Line Items**: `/orders/{orderId}/items/{itemId}` requires the parent `/orders/{orderId}` to exist (or `existsAfter` during batch creation) and belong to `request.auth.uid`, with `productId` verified via `exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Product Create**: `{ ...validProduct, isPromoted: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Privilege Escalation on User Registration**: `/users/{uid}` created with `{ uid, name, email, role: 'admin', createdAt, updatedAt }` -> Rejected by `incoming().role == 'customer'`.
3. **Self-Role Update**: Authenticated customer updates `/users/{uid}` with `{ role: 'admin', updatedAt: request.time }` -> Rejected by `affectedKeys().hasOnly(['name', 'phone', ...])`.
4. **Unverified Email Spoofing Admin**: Token with `email: 'ivannizzy20@gmail.com'` and `email_verified: false` creating `/products/p1` -> Rejected by `request.auth.token.email_verified == true`.
5. **Blanket User List Scraping**: Non-admin customer running `getDocs(collection(db, 'users'))` -> Rejected by `allow list: if isAdmin()`.
6. **Cross-User Order Read / List**: Customer A reading `/orders/orderB` or listing `/orders` without `where('userId', '==', uidA)` -> Rejected by `resource.data.userId == request.auth.uid`.
7. **Order Status Shortcutting**: Customer creating `/orders/o1` with `status: 'paid'` or `'delivered'` -> Rejected by `incoming().status == 'pending'`.
8. **Terminal State Tampering**: Customer updating an already `'delivered'` or `'cancelled'` order back to `'pending'` -> Rejected by `existing().status == 'pending' && incoming().status == 'cancelled'`.
9. **Orphan Stock Depletion**: Customer updating `/products/p1` `{ stock: 0, updatedAt: request.time, lastOrderId: 'fake' }` without creating `/orders/fake` in the same batch -> Rejected by `existsAfter` / `getAfter`.
10. **ID Poisoning Attack**: Writing `/products/<1500-char-id>` or `/orders/../../etc` -> Rejected by `isValidId()` (`size() <= 128 && matches('^[a-zA-Z0-9_\\-]+$')`).
11. **Backdated Timestamp Forgery**: Creating an order with `createdAt: Timestamp(2020-01-01)` -> Rejected by `incoming().createdAt == request.time`.
12. **Orphan OrderItem Injection**: Creating `/orders/otherOrder/items/i1` where parent order belongs to another user or `productId` does not exist -> Rejected by `getAfter` ownership and `exists()` product check.
