# KDH PROJECT — Integrated Tender & Project Management System

## Architecture Overview

- **Pattern**: Modular Monolith (Next.js App Router + Server Actions + Route Handlers + Service Layer + Prisma ORM + PostgreSQL 16+).
- **Business Identifier**: Permanent, unique `tenderCode` (e.g., `KDH-2026-0001`), generated atomically via a PostgreSQL sequence/counter table (`TenderSequence`) per year. Internal primary keys are UUIDs.
- **UI/Design System**: Enterprise navy (`#0F2544` / `#1E3A5F`), white, and neutral-grey palette with consistent status tokens:
  - Red: Pending / Overdue
  - Yellow: In Progress / Follow-up
  - Green: Submitted / Received / Completed
  - Grey: Inactive / Not Applicable

## Database Schema Decisions

1. **Identity & RBAC**:
   - `User`, `Role`, `Permission`, `RolePermission`, `UserRole`, `Department`, `SystemSetting`, `NotificationPreference`.
   - 5 core roles: `ADMIN`, `MANAGEMENT`, `TENDER_DEPT`, `ACCOUNTS_FINANCE`, `PROJECT_EXECUTION`.
   - Server-side permission enforcement on every Server Action and Route Handler (`requirePermission`).
2. **Tender Lifecycle**:
   - `Tender` (central master, linked by `id` UUID and `tenderCode` e.g. `KDH-2026-0001`).
   - `EMDRecord` (multiple per tender, tracks DD/FDR/BG/Online, validity, status).
   - `TenderResult` (history records with `isCurrent` flag; at most one current effective result per tender).
   - `EMDRelease` (for non-L1 tenders).
   - `SecurityDeposit` (for L1 tenders).
   - `WorkOrder` (for L1 tenders).
   - `ThreeAActivity` (multiple Form 3A activities per tender).
3. **Project Lifecycle**:
   - `ProjectExecution` (initiated from received Work Order).
   - `ProjectMilestone` & `WorkProgressUpdate` (progress history).
   - `Bill` & `Payment` (multiple bills per execution, multiple partial payments per bill; `outstandingAmount` = `billAmount - sum(valid payments)`).
   - `FinalClosure` (checklist-gated closure; 100% progress does not auto-close).
4. **Supporting Entities**:
   - `Document` (metadata + R2/S3 object key, linked to `tenderId` and optional entity type/id).
   - `Notification` & `NotificationDelivery` (in-app + email delivery logs, deduplication key).
   - `AuditLog` (append-only, tracks `previousValues`, `newValues`, `userId`, `tenderId`, `ipAddress`).
   - `ImportJob`, `ImportRowError`, `ExportJob`.

## Business Rules

- **EMD Pending**: Computed dynamically from `Tender` (where `emdAmount > 0` and not cancelled/archived) and its `EMDRecord`s. Never stored as a separate manually maintained table.
- **L1 vs Non-L1 Workflow**:
  - Recording `L1` result in a DB transaction initiates `SecurityDeposit` (Pending) and `WorkOrder` (Awaited) if not already present.
  - Recording non-`L1` (`L2`, `L3`, `UNSUCCESSFUL`) in a DB transaction initiates `EMDRelease` (Not Requested) if not already present.
  - Re-saving a result does not duplicate downstream records.
  - Changing a result after downstream records exist sets `requiresAdminReview = true` and logs an audit entry without deleting financial records.
- **Billing & Payments**:
  - Payments are append-only; original `billAmount` is never overwritten.
  - Recording a payment runs in a DB transaction and updates bill payment status (`UNPAID`, `PARTIAL`, `PAID`) and execution billing/payment status.
- **Final Closure**:
  - Requires completion confirmation, financial clearance verification, and SD release verification before `CLOSED` status is permitted by authorized roles (`ADMIN` / `MANAGEMENT`).

## Implementation Progress

- [x] Phase 0: Workspace & Next.js initialization
- [x] Phase 1: Foundation (Schema, Auth.js, RBAC, Layout, Tender Register)
- [x] Phase 2: Tender Management (EMD, Computed EMD Pending, Results, EMD Release, Security Deposits)
- [x] Phase 3: Project Management (Work Orders, 3A, Execution, Bills & Payments, Final Closure)
- [x] Phase 4: Management & Automation (Dashboard, Notifications, Documents, Import/Export, Reports, Audit)
- [x] Phase 5: Production (Unit tests, Docker Compose, Caddy HTTPS, Backup/Restore scripts, Deployment Guide)

## Verification Results

- `pnpm run typecheck` (`tsc --noEmit`): Passed (0 errors)
- `pnpm run lint` (`eslint`): Passed (0 errors, 1 React Compiler memoization warning on TanStack Table `useReactTable`)
- `pnpm run test` (`vitest run`): Passed (3 test files, 9 tests)
- `pnpm exec next build --webpack`: Passed (all 28 app & API routes built)
- Note: PostgreSQL migrations (`npx prisma migrate dev` / `deploy`) and `npx prisma db seed` require a running PostgreSQL instance configured via `DATABASE_URL`.

## Prototype Mode

- Hardcoded sample data for UI/prototype testing is isolated in `src/lib/prototype-data.ts` and documented in `PROTOTYPE_DATA.md` for easy removal before production.

## Environment Configuration

See `.env.example` for all required environment variables (`DATABASE_URL`, `AUTH_SECRET`, `S3_*`, `SMTP_*`, `CRON_SECRET`).

## Deployment Instructions

See `README.md` and `docker-compose.yml` for containerized deployment with PostgreSQL, Next.js, background worker, Caddy reverse proxy, and automated daily PostgreSQL backups.
