import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { getComputedEMDPending } from "@/server/services/emd.service";
import { writeAuditLog } from "@/server/services/audit.service";
import { generateTenderCode } from "@/server/services/sequence.service";
import { ImportJobStatus, ImportType, Prisma, TenderStatus } from "@prisma/client";

const INR_NUM_FMT = "₹#,##0.00";

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F2544" },
  };
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
}

export type ExportModuleType =
  | "tenders"
  | "emd"
  | "emd-pending"
  | "results"
  | "emd-release"
  | "security-deposits"
  | "work-orders"
  | "three-a"
  | "execution"
  | "bills"
  | "complete";

export async function generateExcelExport(
  moduleType: ExportModuleType,
  userId: string
): Promise<{ buffer: Buffer; fileName: string }> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "KDH PROJECT";
  wb.created = new Date();

  const includeAll = moduleType === "complete";

  if (includeAll || moduleType === "tenders") {
    const ws = wb.addWorksheet("Tender Register");
    ws.columns = [
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Serial No.", key: "serialNumber", width: 14 },
      { header: "Department", key: "department", width: 28 },
      { header: "Work Name", key: "workName", width: 42 },
      { header: "Estimated Amount (INR)", key: "estimatedAmount", width: 22 },
      { header: "Tender Fee (INR)", key: "tenderFee", width: 18 },
      { header: "EMD Amount (INR)", key: "emdAmount", width: 18 },
      { header: "Submission Date", key: "submissionLastDate", width: 18 },
      { header: "Status", key: "status", width: 18 },
    ];
    styleHeaderRow(ws.getRow(1));
    const tenders = await prisma.tender.findMany({
      where: { isArchived: false },
      include: { department: true },
      orderBy: { createdAt: "desc" },
    });
    for (const t of tenders) {
      const row = ws.addRow({
        tenderCode: t.tenderCode,
        serialNumber: t.serialNumber ?? "",
        department: t.department.name,
        workName: t.workName,
        estimatedAmount: Number(t.estimatedAmount),
        tenderFee: Number(t.tenderFee),
        emdAmount: Number(t.emdAmount),
        submissionLastDate: t.submissionLastDate,
        status: t.status,
      });
      row.getCell("estimatedAmount").numFmt = INR_NUM_FMT;
      row.getCell("tenderFee").numFmt = INR_NUM_FMT;
      row.getCell("emdAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "emd") {
    const ws = wb.addWorksheet("EMD Records");
    ws.columns = [
      { header: "EMD Code", key: "emdCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "EMD Amount (INR)", key: "emdAmount", width: 20 },
      { header: "Type", key: "emdType", width: 12 },
      { header: "Bank Name", key: "bankName", width: 24 },
      { header: "Instrument No.", key: "instrumentNumber", width: 20 },
      { header: "Validity Date", key: "validityDate", width: 16 },
      { header: "Status", key: "status", width: 22 },
    ];
    styleHeaderRow(ws.getRow(1));
    const records = await prisma.eMDRecord.findMany({
      include: { tender: true },
      orderBy: { createdAt: "desc" },
    });
    for (const r of records) {
      const row = ws.addRow({
        emdCode: r.emdCode,
        tenderCode: r.tender.tenderCode,
        workName: r.tender.workName,
        emdAmount: Number(r.emdAmount),
        emdType: r.emdType,
        bankName: r.bankName ?? "",
        instrumentNumber: r.instrumentNumber ?? "",
        validityDate: r.validityDate ?? "",
        status: r.status,
      });
      row.getCell("emdAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "emd-pending") {
    const ws = wb.addWorksheet("EMD Pending");
    ws.columns = [
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "Department", key: "departmentName", width: 26 },
      { header: "EMD Amount (INR)", key: "emdAmount", width: 20 },
      { header: "Required By", key: "requiredByDate", width: 16 },
      { header: "Pending Reason", key: "pendingReason", width: 32 },
      { header: "Urgency", key: "urgency", width: 14 },
    ];
    styleHeaderRow(ws.getRow(1));
    const items = await getComputedEMDPending();
    for (const item of items) {
      const row = ws.addRow({
        tenderCode: item.tenderCode,
        workName: item.workName,
        departmentName: item.departmentName,
        emdAmount: Number(item.emdAmount),
        requiredByDate: item.requiredByDate,
        pendingReason: item.pendingReason,
        urgency: item.urgency,
      });
      row.getCell("emdAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "results") {
    const ws = wb.addWorksheet("Tender Results");
    ws.columns = [
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "Our Quoted (INR)", key: "ourQuotedAmount", width: 20 },
      { header: "Our Rank", key: "ourRank", width: 14 },
      { header: "L1 Bidder", key: "l1BidderName", width: 26 },
      { header: "L1 Quoted (INR)", key: "l1QuotedAmount", width: 20 },
      { header: "Result Date", key: "resultDate", width: 16 },
      { header: "Final Result", key: "finalResult", width: 18 },
    ];
    styleHeaderRow(ws.getRow(1));
    const results = await prisma.tenderResult.findMany({
      where: { isCurrent: true },
      include: { tender: true },
      orderBy: { resultDate: "desc" },
    });
    for (const r of results) {
      const row = ws.addRow({
        tenderCode: r.tender.tenderCode,
        workName: r.tender.workName,
        ourQuotedAmount: r.ourQuotedAmount ? Number(r.ourQuotedAmount) : "",
        ourRank: r.ourRank,
        l1BidderName: r.l1BidderName ?? "",
        l1QuotedAmount: r.l1QuotedAmount ? Number(r.l1QuotedAmount) : "",
        resultDate: r.resultDate,
        finalResult: r.finalResult,
      });
      if (r.ourQuotedAmount) row.getCell("ourQuotedAmount").numFmt = INR_NUM_FMT;
      if (r.l1QuotedAmount) row.getCell("l1QuotedAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "emd-release") {
    const ws = wb.addWorksheet("EMD Release");
    ws.columns = [
      { header: "Release Code", key: "releaseCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "EMD Amount (INR)", key: "emdAmount", width: 20 },
      { header: "Instrument Details", key: "instrumentDetails", width: 26 },
      { header: "Request Date", key: "releaseRequestDate", width: 16 },
      { header: "Received Date", key: "receivedDate", width: 16 },
      { header: "Status", key: "status", width: 20 },
    ];
    styleHeaderRow(ws.getRow(1));
    const items = await prisma.eMDRelease.findMany({
      include: { tender: true },
      orderBy: { createdAt: "desc" },
    });
    for (const r of items) {
      const row = ws.addRow({
        releaseCode: r.releaseCode,
        tenderCode: r.tender.tenderCode,
        workName: r.tender.workName,
        emdAmount: Number(r.emdAmount),
        instrumentDetails: r.instrumentDetails ?? "",
        releaseRequestDate: r.releaseRequestDate ?? "",
        receivedDate: r.receivedDate ?? "",
        status: r.status,
      });
      row.getCell("emdAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "security-deposits") {
    const ws = wb.addWorksheet("Security Deposits");
    ws.columns = [
      { header: "SD Code", key: "sdCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "SD Amount (INR)", key: "sdAmount", width: 20 },
      { header: "SD Type", key: "sdType", width: 12 },
      { header: "Bank", key: "bankName", width: 24 },
      { header: "Instrument No.", key: "instrumentNumber", width: 20 },
      { header: "Validity", key: "validityDate", width: 16 },
      { header: "Status", key: "status", width: 18 },
    ];
    styleHeaderRow(ws.getRow(1));
    const sds = await prisma.securityDeposit.findMany({
      include: { tender: true },
      orderBy: { createdAt: "desc" },
    });
    for (const s of sds) {
      const row = ws.addRow({
        sdCode: s.sdCode,
        tenderCode: s.tender.tenderCode,
        workName: s.tender.workName,
        sdAmount: Number(s.sdAmount),
        sdType: s.sdType,
        bankName: s.bankName ?? "",
        instrumentNumber: s.instrumentNumber ?? "",
        validityDate: s.validityDate ?? "",
        status: s.status,
      });
      row.getCell("sdAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "work-orders") {
    const ws = wb.addWorksheet("Work Orders");
    ws.columns = [
      { header: "WO Code", key: "woCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "WO Number", key: "workOrderNumber", width: 22 },
      { header: "WO Amount (INR)", key: "workOrderAmount", width: 20 },
      { header: "Expected Date", key: "expectedWorkOrderDate", width: 16 },
      { header: "Received Date", key: "workOrderReceivedDate", width: 16 },
      { header: "Status", key: "status", width: 18 },
    ];
    styleHeaderRow(ws.getRow(1));
    const wos = await prisma.workOrder.findMany({
      include: { tender: true },
      orderBy: { createdAt: "desc" },
    });
    for (const w of wos) {
      const row = ws.addRow({
        woCode: w.woCode,
        tenderCode: w.tender.tenderCode,
        workName: w.tender.workName,
        workOrderNumber: w.workOrderNumber ?? "",
        workOrderAmount: w.workOrderAmount ? Number(w.workOrderAmount) : "",
        expectedWorkOrderDate: w.expectedWorkOrderDate ?? "",
        workOrderReceivedDate: w.workOrderReceivedDate ?? "",
        status: w.status,
      });
      if (w.workOrderAmount) row.getCell("workOrderAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "three-a") {
    const ws = wb.addWorksheet("3A Management");
    ws.columns = [
      { header: "3A Code", key: "activityCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Required Action", key: "requiredAction", width: 38 },
      { header: "Due Date", key: "dueDate", width: 16 },
      { header: "Pending With", key: "pendingWith", width: 22 },
      { header: "Status", key: "status", width: 20 },
    ];
    styleHeaderRow(ws.getRow(1));
    const items = await prisma.threeAActivity.findMany({
      include: { tender: true },
      orderBy: { createdAt: "desc" },
    });
    for (const item of items) {
      ws.addRow({
        activityCode: item.activityCode,
        tenderCode: item.tender.tenderCode,
        requiredAction: item.requiredAction,
        dueDate: item.dueDate ?? "",
        pendingWith: item.pendingWith ?? "",
        status: item.status,
      });
    }
  }

  if (includeAll || moduleType === "execution") {
    const ws = wb.addWorksheet("Work Execution");
    ws.columns = [
      { header: "Execution Code", key: "executionCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Work Name", key: "workName", width: 38 },
      { header: "WO Number", key: "workOrderNumber", width: 20 },
      { header: "WO Amount (INR)", key: "workOrderAmount", width: 20 },
      { header: "Progress %", key: "progressPercentage", width: 14 },
      { header: "Status", key: "status", width: 18 },
      { header: "Bill Status", key: "billStatus", width: 18 },
      { header: "Payment Status", key: "paymentStatus", width: 18 },
    ];
    styleHeaderRow(ws.getRow(1));
    const execs = await prisma.projectExecution.findMany({
      include: { tender: true },
      orderBy: { createdAt: "desc" },
    });
    for (const e of execs) {
      const row = ws.addRow({
        executionCode: e.executionCode,
        tenderCode: e.tender.tenderCode,
        workName: e.tender.workName,
        workOrderNumber: e.workOrderNumber ?? "",
        workOrderAmount: Number(e.workOrderAmount),
        progressPercentage: e.progressPercentage,
        status: e.status,
        billStatus: e.billStatus,
        paymentStatus: e.paymentStatus,
      });
      row.getCell("workOrderAmount").numFmt = INR_NUM_FMT;
    }
  }

  if (includeAll || moduleType === "bills") {
    const ws = wb.addWorksheet("Bills & Payments");
    ws.columns = [
      { header: "Bill Code", key: "billCode", width: 18 },
      { header: "Tender ID", key: "tenderCode", width: 18 },
      { header: "Bill Number", key: "billNumber", width: 18 },
      { header: "Bill Date", key: "billDate", width: 16 },
      { header: "Bill Amount (INR)", key: "billAmount", width: 20 },
      { header: "Paid Amount (INR)", key: "paidAmount", width: 20 },
      { header: "Outstanding (INR)", key: "outstanding", width: 20 },
      { header: "Status", key: "paymentStatus", width: 16 },
    ];
    styleHeaderRow(ws.getRow(1));
    const bills = await prisma.bill.findMany({
      include: {
        tender: true,
        payments: { where: { isValid: true } },
      },
      orderBy: { billDate: "desc" },
    });
    for (const b of bills) {
      const paid = b.payments.reduce((s, p) => s + Number(p.amountReceived), 0);
      const outstanding = Math.max(0, Number(b.billAmount) - paid);
      const row = ws.addRow({
        billCode: b.billCode,
        tenderCode: b.tender.tenderCode,
        billNumber: b.billNumber,
        billDate: b.billDate,
        billAmount: Number(b.billAmount),
        paidAmount: paid,
        outstanding,
        paymentStatus: b.paymentStatus,
      });
      row.getCell("billAmount").numFmt = INR_NUM_FMT;
      row.getCell("paidAmount").numFmt = INR_NUM_FMT;
      row.getCell("outstanding").numFmt = INR_NUM_FMT;
    }
  }

  const fileName = `KDH-${moduleType}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  const arrayBuffer = await wb.xlsx.writeBuffer();
  const buffer = Buffer.from(arrayBuffer);

  await prisma.exportJob.create({
    data: {
      exportType: moduleType,
      fileName,
      createdById: userId,
    },
  });

  await writeAuditLog({
    userId,
    action: "EXCEL_EXPORT",
    entityType: "ExportJob",
    entityId: fileName,
    newValues: { moduleType, fileName },
  });

  return { buffer, fileName };
}

export interface ParsedSheetPreview {
  sheetNames: string[];
  headers: string[];
  rows: Record<string, unknown>[];
}

export async function parseExcelBuffer(
  buffer: Buffer,
  sheetName?: string
): Promise<ParsedSheetPreview> {
  const wb = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await wb.xlsx.load(buffer as any);
  const sheetNames = wb.worksheets.map((ws) => ws.name);
  const ws = sheetName ? wb.getWorksheet(sheetName) : wb.worksheets[0];
  if (!ws) {
    throw new Error("No worksheet found in uploaded Excel file.");
  }

  // Auto-detect header row (supports Row 1 standard headers OR Row 2 headers when Row 1 is a merged KDH title banner)
  let headerRowIndex = 1;
  const row1Values: string[] = [];
  ws.getRow(1).eachCell((cell) => {
    const val = cell.value;
    const str =
      val && typeof val === "object" && "result" in val
        ? String(val.result ?? "")
        : String(val ?? "");
    if (str.trim()) row1Values.push(str.trim());
  });
  const uniqueRow1 = new Set(row1Values);
  if (ws.rowCount >= 2 && (uniqueRow1.size <= 1 || row1Values[0]?.startsWith("KDH |"))) {
    headerRowIndex = 2;
  }

  const headerRow = ws.getRow(headerRowIndex);
  const headers: string[] = [];
  headerRow.eachCell((cell, colNumber) => {
    const rawVal = cell.value;
    const text =
      rawVal && typeof rawVal === "object" && "richText" in rawVal
        ? rawVal.richText.map((t) => t.text).join("")
        : rawVal && typeof rawVal === "object" && "result" in rawVal
        ? String(rawVal.result ?? "")
        : String(rawVal ?? "");
    headers[colNumber - 1] = text.replace(/\n/g, " ").trim() || `Column_${colNumber}`;
  });

  const rows: Record<string, unknown>[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber <= headerRowIndex) return;
    const obj: Record<string, unknown> = { __rowNumber: rowNumber };
    let hasValue = false;
    headers.forEach((header, idx) => {
      if (!header) return;
      const val = row.getCell(idx + 1).value;
      if (val !== null && val !== undefined && val !== "") hasValue = true;
      obj[header] =
        val && typeof val === "object" && "result" in val ? val.result : val;
    });
    if (hasValue) rows.push(obj);
  });

  return { sheetNames, headers, rows };
}

export async function commitTenderImport(
  fileName: string,
  sheetName: string,
  rows: Record<string, unknown>[],
  mapping: {
    tenderCode?: string;
    serialNumber?: string;
    department: string;
    workName: string;
    estimatedAmount: string;
    tenderFee?: string;
    emdAmount?: string;
    submissionLastDate: string;
    remarks?: string;
  },
  userId: string
) {
  const job = await prisma.importJob.create({
    data: {
      fileName,
      sheetName,
      importType: ImportType.TENDERS,
      status: ImportJobStatus.PROCESSING,
      totalRows: rows.length,
      createdById: userId,
    },
  });

  let successRows = 0;
  let errorRows = 0;

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const rowNumber = Number(raw.__rowNumber ?? i + 2);
    const providedCode = mapping.tenderCode
      ? String(raw[mapping.tenderCode] ?? "").trim()
      : "";

    try {
      const workName = String(raw[mapping.workName] ?? "").trim();
      const deptName = String(raw[mapping.department] ?? "").trim();
      const estAmt = Number(raw[mapping.estimatedAmount] ?? 0);
      const feeAmt = mapping.tenderFee ? Number(raw[mapping.tenderFee] ?? 0) : 0;
      const emdAmt = mapping.emdAmount ? Number(raw[mapping.emdAmount] ?? 0) : 0;
      const dateRaw = raw[mapping.submissionLastDate];
      const subDate =
        dateRaw instanceof Date ? dateRaw : new Date(String(dateRaw ?? ""));

      if (!workName) throw new Error("Missing mandatory Work Name");
      if (!deptName) throw new Error("Missing mandatory Department");
      if (Number.isNaN(estAmt) || estAmt < 0)
        throw new Error("Invalid Estimated Amount");
      if (Number.isNaN(subDate.getTime()))
        throw new Error("Invalid Submission Date");

      if (providedCode) {
        const dup = await prisma.tender.findUnique({
          where: { tenderCode: providedCode },
        });
        if (dup) {
          throw new Error(`Duplicate Tender ID: ${providedCode}`);
        }
      }

      await prisma.$transaction(async (tx) => {
        const dept = await tx.department.upsert({
          where: { name: deptName },
          update: {},
          create: { name: deptName },
        });

        const tenderCode = providedCode || (await generateTenderCode(tx));

        await tx.tender.create({
          data: {
            tenderCode,
            serialNumber: mapping.serialNumber
              ? String(raw[mapping.serialNumber] ?? "").trim() || null
              : null,
            departmentId: dept.id,
            workName,
            estimatedAmount: new Prisma.Decimal(estAmt),
            tenderFee: new Prisma.Decimal(Number.isNaN(feeAmt) ? 0 : feeAmt),
            emdAmount: new Prisma.Decimal(Number.isNaN(emdAmt) ? 0 : emdAmt),
            submissionLastDate: subDate,
            status: TenderStatus.ACTIVE,
            remarks: mapping.remarks
              ? String(raw[mapping.remarks] ?? "").trim() || null
              : null,
            createdById: userId,
            updatedById: userId,
          },
        });
      });

      successRows++;
    } catch (err) {
      errorRows++;
      await prisma.importRowError.create({
        data: {
          importJobId: job.id,
          rowNumber,
          tenderCode: providedCode || null,
          errorMessage: err instanceof Error ? err.message : "Unknown import error",
          rawData: raw as Prisma.InputJsonValue,
        },
      });
    }
  }

  const completed = await prisma.importJob.update({
    where: { id: job.id },
    data: {
      status: ImportJobStatus.COMPLETED,
      successRows,
      errorRows,
      completedAt: new Date(),
    },
    include: { errors: true },
  });

  await writeAuditLog({
    userId,
    action: "EXCEL_IMPORT_COMMITTED",
    entityType: "ImportJob",
    entityId: job.id,
    newValues: { fileName, totalRows: rows.length, successRows, errorRows },
  });

  return completed;
}
