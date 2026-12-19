import * as React from "react";
import { cn, getStatusBadgeClasses, type StatusTone } from "@/lib/utils";

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  // Red: Pending / Overdue / Unsuccessful / Cancelled
  PENDING: "red",
  PENDING_PREPARATION: "red",
  NOT_REQUESTED: "red",
  OVERDUE: "red",
  UNPAID: "red",
  UNSUCCESSFUL: "red",
  NON_L1: "red",
  CANCELLED: "red",
  NOT_STARTED: "red",
  NOT_INITIATED: "red",
  DUE_TODAY: "red",

  // Yellow: In Progress / Follow-up / Partial / Awaited
  IN_PREPARATION: "yellow",
  PREPARED: "yellow",
  FOLLOW_UP_REQUIRED: "yellow",
  REQUEST_PENDING: "yellow",
  APPLIED: "yellow",
  PROCESSING: "yellow",
  AWAITED: "yellow",
  AWAITING_INFORMATION: "yellow",
  UNDER_EVALUATION: "yellow",
  IN_PROGRESS: "yellow",
  MOBILISATION: "yellow",
  ON_HOLD: "yellow",
  PARTIAL: "yellow",
  PARTIALLY_BILLED: "yellow",
  DOCUMENTATION_PENDING: "yellow",
  FINANCIAL_CLEARANCE_PENDING: "yellow",
  SD_RELEASE_PENDING: "yellow",
  DUE_SOON: "yellow",

  // Green: Submitted / Received / Completed / L1 / Paid / Closed
  ACTIVE: "green",
  SUBMITTED: "green",
  ACKNOWLEDGED: "green",
  RECEIVED: "green",
  RELEASED: "green",
  L1: "green",
  COMPLETED: "green",
  PAID: "green",
  FINAL_BILLED: "green",
  VERIFIED: "green",
  READY_FOR_CLOSURE: "green",
  CLOSED: "green",

  // Grey: Inactive / Not Applicable / Draft / Archived
  DRAFT: "grey",
  ARCHIVED: "grey",
  NOT_APPLICABLE: "grey",
  NOT_BILLED: "grey",
  L2: "grey",
  L3: "grey",
};

export function StatusBadge({
  status,
  tone,
  className,
}: {
  status: string;
  tone?: StatusTone;
  className?: string;
}) {
  const resolvedTone = tone ?? STATUS_TONE_MAP[status] ?? "grey";
  const label = status.replace(/_/g, " ");

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap transition-colors duration-150",
        getStatusBadgeClasses(resolvedTone),
        className
      )}
    >
      {label}
    </span>
  );
}
