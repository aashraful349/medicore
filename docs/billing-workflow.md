# MediCore Billing, Payments & Refunds Workflow

This document describes the invoicing, payment processing, idempotency, receipt generation, and refund workflows implemented in `server/src/modules/billing/`.

## 1. Financial Engineering Guarantees

- **Exact Decimal Arithmetic**: All line totals, subtotals, discounts, taxes, payments, refunds, and outstanding balances use `Prisma.Decimal` (`decimal.js` via [money.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/src/utils/money.ts)) with `ROUND_HALF_UP` at 2 decimal places — never JavaScript `number` arithmetic.
- **Transactional Integrity**: Every invoice creation, item addition, payment, and refund approval executes inside a Prisma database transaction (`prisma.$transaction`) with `AuditLog` entries.
- **Idempotency Keys**: `POST /api/v1/billing/invoices/:invoiceId/payments` accepts `Idempotency-Key` (header or `idempotencyKey` body field), stored in `payments.transaction_reference` (`@unique`). Replaying a request with the same key returns the original payment without double-charging.
- **Immutable Financial Records**: `SUCCEEDED` payments and `PROCESSED` refunds cannot be modified or deleted. Invoices with payments cannot be voided or have items edited (refunds must be used instead).
- **Modular Online Payment Gateway**: [payment-gateway.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/src/modules/billing/payment-gateway.ts) defines `PaymentGatewayProvider` with `SimulatedPaymentGateway` for development; sensitive card numbers/CVVs are never stored.

## 2. Supported Payment Methods

- `CASH`
- `CARD`
- `MOBILE_BANKING` (mapped to `MOBILE_MONEY` in PostgreSQL)
- `ONLINE` (routed through `PaymentGatewayProvider`)
- `BANK_TRANSFER` / `INSURANCE`

## 3. API Endpoints (`/api/v1/billing`)

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `POST` | `/invoices` | `RECEPTIONIST` (branch), `ADMIN` | Generate invoice with multiple consultation/diagnostic items, discounts, and taxes. |
| `GET` | `/invoices` | `PATIENT` (self), `RECEPTIONIST` (branch), `ADMIN` | Search & filter invoices. |
| `GET` | `/invoices/:invoiceId` | `PATIENT` (self), `RECEPTIONIST` (branch), `ADMIN` | Get full invoice details, items, payments, and refunds. |
| `POST` | `/invoices/:invoiceId/items` | `RECEPTIONIST` (branch), `ADMIN` | Add item to an unpaid `DRAFT`/`ISSUED` invoice and recalculate totals. |
| `PATCH` | `/invoices/:invoiceId/status` | `RECEPTIONIST` (branch), `ADMIN` | Issue a `DRAFT` invoice (`ISSUED`) or void an unpaid invoice (`VOID`). |
| `POST` | `/invoices/:invoiceId/payments` | `PATIENT` (self, `ONLINE` only), `RECEPTIONIST` (branch), `ADMIN` | Record full or partial payment with `Idempotency-Key` protection. |
| `GET` | `/payments` | `PATIENT` (self), `RECEPTIONIST` (branch), `ADMIN` | List payment history. |
| `GET` | `/payments/:paymentId/receipt` | `PATIENT` (self), `RECEPTIONIST` (branch), `ADMIN` | Generate structured payment receipt with updated balance due. |
| `POST` | `/invoices/:invoiceId/refunds` | `RECEPTIONIST` (branch), `ADMIN` | Submit refund request against a `SUCCEEDED` payment. |
| `GET` | `/refunds` | `RECEPTIONIST` (branch), `ADMIN` | List refund requests and history. |
| `POST` | `/refunds/:refundId/review` | `ADMIN` | Approve & process (`PROCESSED`) or reject (`REJECTED`) a refund request. |
