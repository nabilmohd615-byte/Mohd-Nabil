# Operix Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. All ERP documents belong strictly to `/users/{userId}/...` where `userId == request.auth.uid`, `request.auth != null`, and `request.auth.token.email_verified == true`.
2. Every document requires `ownerId == request.auth.uid` on creation and forbids changing `ownerId` or `createdAt` on update.
3. Server timestamps (`request.time`) are mandatory for `createdAt` on create and `updatedAt` on update.
4. `parties` contains customer/supplier PII (`phone`, `email`, `address`) and is readable/listable exclusively by the owning `userId`.
5. `invoices` locks terminal state (`status == 'paid'`) from further modification, bounds `items` to `1..50`, and permits partial/unpaid settlement updates only on `['paidAmount', 'dueAmount', 'status', 'updatedAt']`.
6. `stockMovements` and `ledgerEntries` are append-only audit collections (`allow update: if false`).
7. `xlsxVault` enforces `dataBase64.size() <= 900000` so documents never exceed Firestore's 1 MiB document size ceiling.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1/products/prod_1`.
2. Verified user `u2` reading `/users/u1/parties/cust_1` (cross-user PII access).
3. Verified user `u1` creating a product with `ownerId: "u2"` (identity spoofing).
4. Verified user `u1` creating a product with an unverified email token (`email_verified: false`).
5. Verified user `u1` injecting a shadow field (`isAdmin: true`) into `/users/u1/meta/settings`.
6. Verified user `u1` injecting a 1,500-character document ID (`/{id}`).
7. Verified user `u1` creating a product with `costPrice: -50` or `currentStock: -1`.
8. Verified user `u1` creating a product with a client-forged `createdAt` timestamp not equal to `request.time`.
9. Verified user `u1` updating a product's `createdAt` or `ownerId` field.
10. Verified user `u1` updating a `status: 'paid'` invoice's `totalAmount` or `status`.
11. Verified user `u1` creating an invoice with `items: []` or `items.size() > 50` or invalid item map shape.
12. Verified user `u1` mutating an append-only `stockMovements` or `ledgerEntries` audit record.
