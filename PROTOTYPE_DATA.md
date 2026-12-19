# Prototype Sample Data Log & Removal Guide

This file tracks all hardcoded sample data added for **working prototype mode** (when running without a live PostgreSQL database).

## Source of All Sample Data

- **`src/lib/prototype-data.ts`**: Contains all sample datasets (`PROTO_TENDERS`, `PROTO_DASHBOARD_DATA`, `PROTO_EMD_PENDING`, `PROTO_EMD_RECORDS`, `PROTO_RESULTS`, `PROTO_EMD_RELEASES`, `PROTO_SECURITY_DEPOSITS`, `PROTO_WORK_ORDERS`, `PROTO_THREE_A`, `PROTO_EXECUTIONS`, `PROTO_BILLS`, `PROTO_CLOSURES`, `PROTO_DOCUMENTS`, `PROTO_AUDIT_LOGS`, `PROTO_EMPLOYEES`, `PROTO_DEPARTMENTS`, `PROTO_NOTIFICATIONS`, `PROTO_REPORTS`, `PROTO_SYSTEM_SETTINGS`, `PROTO_NOTIFICATION_PREFERENCES`, `getProtoMyTasks`, `PROTO_EMPLOYEE_WORKLOAD`) and `withPrototypeFallback`.

## Files Wired with Prototype Fallback

1. **Auth Guard & Employee Role Preview**:
   - `src/server/permissions/guard.ts` (`PROTO_AUTH_CONTEXT` + `kdh_proto_role` cookie reader in `getPrototypeContext`)
   - `src/app/(auth)/login/page.tsx` ("Quick Prototype Preview (Sample Data)" buttons for Admin, Management, Tender Dept, Accounts, and Project/Execution)
2. **Layout & Search**:
   - `src/app/(dashboard)/layout.tsx` (`PROTO_NOTIFICATIONS` + `isPrototype` flag)
   - `src/components/layout/app-shell.tsx` (Amber "Prototype Mode" banner + "Switch Employee View" link)
   - `src/app/api/search/route.ts` (Prototype search fallback)
3. **Dashboard & Operational Sheet Pages**:
   - `src/app/(dashboard)/dashboard/page.tsx`
   - `src/app/(dashboard)/tenders/page.tsx` & `src/components/tenders/tenders-client.tsx`
   - `src/app/(dashboard)/tenders/[id]/page.tsx`
   - `src/app/(dashboard)/emd/page.tsx` & `src/components/sheets/emd-sheet-client.tsx`
   - `src/app/(dashboard)/results/page.tsx` & `src/components/sheets/results-sheet-client.tsx`
   - `src/app/(dashboard)/emd-release/page.tsx` & `src/components/sheets/emd-release-sheet-client.tsx`
   - `src/app/(dashboard)/security-deposits/page.tsx` & `src/components/sheets/sd-sheet-client.tsx`
   - `src/app/(dashboard)/work-orders/page.tsx` & `src/components/sheets/work-orders-sheet-client.tsx`
   - `src/app/(dashboard)/three-a/page.tsx` & `src/components/sheets/three-a-sheet-client.tsx`
   - `src/app/(dashboard)/execution/page.tsx` & `src/components/sheets/execution-sheet-client.tsx`
   - `src/app/(dashboard)/bills/page.tsx` & `src/components/sheets/bills-sheet-client.tsx`
   - `src/app/(dashboard)/closure/page.tsx` & `src/components/closure/closure-client.tsx`
   - `src/app/(dashboard)/documents/page.tsx`
   - `src/app/(dashboard)/reports/page.tsx`
   - `src/app/(dashboard)/employees/page.tsx` & `src/components/admin/employees-client.tsx`
   - `src/app/(dashboard)/activity-logs/page.tsx`
   - `src/app/(dashboard)/settings/page.tsx`

## How to Disable or Remove Before Production

### Option A: Quick Disable via Environment Variable
Set `PROTOTYPE_MODE=false` in `.env`. Any missing DB connection will then throw/redirect to `/login` instead of falling back to sample data.

### Option B: Complete Code Removal
1. Delete `src/lib/prototype-data.ts` and `PROTOTYPE_DATA.md`.
2. Search for `prototype-data` across `src/` (`rg -n "prototype-data" src/`) and remove the `withPrototypeFallback` wrappers and `PROTO_*` imports in the files listed above.
3. Remove the "Open Working Prototype (Sample Data)" button in `src/app/(auth)/login/page.tsx`.
4. Remove the `isPrototype` banner in `src/components/layout/app-shell.tsx`.
