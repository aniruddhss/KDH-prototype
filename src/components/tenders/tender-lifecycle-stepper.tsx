"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface LifecycleStage {
  id: string;
  tabId: string;
  label: string;
  sublabel: string;
  state: "done" | "current" | "action_needed" | "upcoming" | "na";
}

interface TenderLifecycleStepperProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tender: any;
  onSelectTab: (tabId: string) => void;
}

export function computeTenderLifecycle(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tender: any
): {
  stages: LifecycleStage[];
  nextAction: { label: string; tabId: string; tone: "amber" | "red" | "green" };
} {
  const emdRequired = Number(tender.emdAmount ?? 0) > 0;
  const emds = tender.emdRecords ?? [];
  const latestEmd = emds[0];
  const currentResult = (tender.results ?? []).find(
    (r: { isCurrent: boolean }) => r.isCurrent
  );
  const isL1 = currentResult?.finalResult === "L1";
  const isNonL1 =
    currentResult &&
    ["L2", "L3", "UNSUCCESSFUL"].includes(currentResult.finalResult);

  const releases = tender.emdReleases ?? [];
  const sds = tender.securityDeposits ?? [];
  const wos = tender.workOrders ?? [];
  const threeAs = tender.threeAActivities ?? [];
  const execs = tender.executions ?? [];
  const bills = tender.bills ?? [];
  const closures = execs[0]?.closures ?? [];

  // Stage 1: Tender Entry
  const stages: LifecycleStage[] = [
    {
      id: "entry",
      tabId: "overview",
      label: "1. Tender Entry",
      sublabel: tender.tenderCode,
      state: "done",
    },
  ];

  // Stage 2: EMD
  const emdDone =
    !emdRequired ||
    (latestEmd &&
      ["SUBMITTED", "ACKNOWLEDGED"].includes(latestEmd.status));
  stages.push({
    id: "emd",
    tabId: "emd",
    label: "2. EMD",
    sublabel: !emdRequired
      ? "Not Required"
      : latestEmd
      ? latestEmd.status.replace(/_/g, " ")
      : "Pending Entry",
    state: !emdRequired
      ? "na"
      : emdDone
      ? "done"
      : latestEmd
      ? "current"
      : "action_needed",
  });

  // Stage 3: Tender Result
  stages.push({
    id: "result",
    tabId: "results",
    label: "3. Result",
    sublabel: currentResult
      ? currentResult.finalResult
      : "Awaited",
    state: currentResult
      ? currentResult.finalResult === "AWAITED"
        ? "current"
        : "done"
      : emdDone
      ? "action_needed"
      : "upcoming",
  });

  // Branch A: Non-L1 -> EMD Release
  if (isNonL1) {
    const rel = releases[0];
    const relDone = rel && ["RECEIVED", "CLOSED"].includes(rel.status);
    stages.push({
      id: "emd-release",
      tabId: "emd-release",
      label: "4. EMD Release",
      sublabel: rel ? rel.status.replace(/_/g, " ") : "Not Requested",
      state: relDone ? "done" : rel ? "current" : "action_needed",
    });

    return {
      stages,
      nextAction: relDone
        ? {
            label: "Non-L1 lifecycle complete (EMD Released).",
            tabId: "emd-release",
            tone: "green",
          }
        : {
            label: "Follow up and record EMD Release for this Non-L1 tender.",
            tabId: "emd-release",
            tone: "amber",
          },
    };
  }

  // Branch B: L1 or Pre-Result -> Full Project Lifecycle
  const sd = sds[0];
  const sdDone =
    sd && ["SUBMITTED", "ACKNOWLEDGED", "RELEASED", "CLOSED"].includes(sd.status);
  stages.push({
    id: "sd",
    tabId: "security-deposit",
    label: "4. Security Deposit",
    sublabel: sd ? sd.status.replace(/_/g, " ") : isL1 ? "Pending" : "If L1",
    state: sdDone ? "done" : isL1 ? (sd ? "current" : "action_needed") : "upcoming",
  });

  const wo = wos[0];
  const woDone = wo && ["RECEIVED", "CLOSED"].includes(wo.status);
  stages.push({
    id: "wo",
    tabId: "work-orders",
    label: "5. Work Order",
    sublabel: wo ? wo.status.replace(/_/g, " ") : isL1 ? "Awaited" : "If L1",
    state: woDone ? "done" : isL1 ? (wo ? "current" : "action_needed") : "upcoming",
  });

  if (tender.threeAApplicable) {
    const all3ADone =
      threeAs.length > 0 &&
      threeAs.every(
        (a: { status: string }) =>
          a.status === "COMPLETED" || a.status === "NOT_APPLICABLE"
      );
    stages.push({
      id: "three-a",
      tabId: "three-a",
      label: "6. 3A Docs",
      sublabel:
        threeAs.length === 0
          ? "Pending"
          : all3ADone
          ? "Completed"
          : `${threeAs.length} item(s)`,
      state: all3ADone
        ? "done"
        : isL1
        ? threeAs.length > 0
          ? "current"
          : "action_needed"
        : "upcoming",
    });
  }

  const ex = execs[0];
  const exDone = ex && ["COMPLETED", "CLOSED"].includes(ex.status);
  stages.push({
    id: "execution",
    tabId: "execution",
    label: tender.threeAApplicable ? "7. Execution" : "6. Execution",
    sublabel: ex ? `${ex.progressPercentage}% · ${ex.status.replace(/_/g, " ")}` : "Not Started",
    state: exDone ? "done" : ex ? "current" : woDone ? "action_needed" : "upcoming",
  });

  const allBillsPaid =
    bills.length > 0 &&
    bills.every((b: { paymentStatus: string }) => b.paymentStatus === "PAID");
  stages.push({
    id: "bills",
    tabId: "bills",
    label: tender.threeAApplicable ? "8. Bills & Pay" : "7. Bills & Pay",
    sublabel:
      bills.length === 0
        ? "No Bills"
        : allBillsPaid
        ? "All Paid"
        : `${bills.length} Bill(s)`,
    state: allBillsPaid
      ? "done"
      : bills.length > 0
      ? "current"
      : ex
      ? "action_needed"
      : "upcoming",
  });

  const cls = closures[0];
  const clsDone = cls?.status === "CLOSED";
  stages.push({
    id: "closure",
    tabId: "closure",
    label: tender.threeAApplicable ? "9. Closure" : "8. Closure",
    sublabel: cls ? cls.status.replace(/_/g, " ") : "Pending",
    state: clsDone ? "done" : exDone ? "action_needed" : "upcoming",
  });

  // Determine Next Action
  let nextAction: { label: string; tabId: string; tone: "amber" | "red" | "green" } = {
    label: "Review tender details.",
    tabId: "overview",
    tone: "amber",
  };

  if (emdRequired && !emdDone) {
    nextAction = {
      label: latestEmd
        ? `EMD is "${latestEmd.status.replace(/_/g, " ")}" — submit and record acknowledgement.`
        : "Action Required: Create EMD instrument entry.",
      tabId: "emd",
      tone: "red",
    };
  } else if (!currentResult || currentResult.finalResult === "AWAITED") {
    nextAction = {
      label: "Next Step: Record Tender Opening Result (L1 or Non-L1).",
      tabId: "results",
      tone: "amber",
    };
  } else if (isL1 && !woDone) {
    nextAction = {
      label: wo
        ? `Work Order is "${wo.status.replace(/_/g, " ")}" — update receipt details to start execution.`
        : "Next Step: Update Security Deposit & Work Order details.",
      tabId: "work-orders",
      tone: "amber",
    };
  } else if (woDone && !ex) {
    nextAction = {
      label: "Work Order received — click 'Initiate Execution' to start project tracking.",
      tabId: "work-orders",
      tone: "red",
    };
  } else if (ex && !exDone) {
    nextAction = {
      label: `Project in execution (${ex.progressPercentage}%) — update progress and raise RA bills.`,
      tabId: "execution",
      tone: "amber",
    };
  } else if (exDone && !clsDone) {
    nextAction = {
      label: "Work completed — verify bills, SD release & complete Final Closure checklist.",
      tabId: "bills",
      tone: "amber",
    };
  } else if (clsDone) {
    nextAction = {
      label: "Tender & project lifecycle fully closed.",
      tabId: "overview",
      tone: "green",
    };
  }

  return { stages, nextAction };
}

export function TenderLifecycleStepper({
  tender,
  onSelectTab,
}: TenderLifecycleStepperProps) {
  const router = useRouter();
  const { stages, nextAction } = computeTenderLifecycle(tender);

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Tender Lifecycle Progress (Click any stage to jump)
        </span>
      </div>

      {/* Horizontal Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:flex lg:items-stretch lg:gap-1.5 overflow-x-auto">
        {stages.map((stage, idx) => {
          const isDone = stage.state === "done";
          const isCurrent = stage.state === "current";
          const isAction = stage.state === "action_needed";
          const isNa = stage.state === "na";

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                if (stage.tabId === "closure") {
                  router.push("/closure");
                } else {
                  onSelectTab(stage.tabId);
                }
              }}
              className={cn(
                "group relative flex flex-1 min-w-[115px] flex-col justify-between rounded-md border p-2.5 text-left transition-all hover:shadow-xs",
                isDone && "border-emerald-200 bg-emerald-50/60 hover:border-emerald-400",
                isCurrent && "border-amber-300 bg-amber-50/70 hover:border-amber-500",
                isAction && "border-red-300 bg-red-50/70 hover:border-red-500",
                stage.state === "upcoming" &&
                  "border-slate-200 bg-slate-50/60 hover:border-slate-300",
                isNa && "border-slate-200 bg-slate-100/70 opacity-75"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-slate-800 truncate">
                  {stage.label}
                </span>
                {isDone && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                )}
                {isCurrent && (
                  <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                )}
                {isAction && (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                )}
                {(stage.state === "upcoming" || isNa) && (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
              </div>
              <div className="mt-1 text-[10px] font-medium text-slate-600 truncate">
                {stage.sublabel}
              </div>
              {idx < stages.length - 1 && (
                <ArrowRight className="hidden lg:block absolute -right-2 top-1/2 -translate-y-1/2 z-10 h-3 w-3 text-slate-300 bg-white rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Next Recommended Action Callout */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs",
          nextAction.tone === "red" &&
            "border-red-200 bg-red-50 text-red-800",
          nextAction.tone === "amber" &&
            "border-amber-200 bg-amber-50 text-amber-900",
          nextAction.tone === "green" &&
            "border-emerald-200 bg-emerald-50 text-emerald-800"
        )}
      >
        <span className="font-medium">{nextAction.label}</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 bg-white text-xs"
          onClick={() => onSelectTab(nextAction.tabId)}
        >
          Go to Step
          <ArrowRight className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}
