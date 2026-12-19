import { describe, it, expect, vi, beforeEach } from "vitest";
import ExcelJS from "exceljs";
import { generateTenderCode } from "@/server/services/sequence.service";
import { sortTasksByUrgency } from "@/server/services/accountability.service";
import { parseExcelBuffer } from "@/server/services/excel.service";

describe("Sequence & Workflow Logic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates formatted KDH-YYYY-NNNN tender codes atomically", async () => {
    const mockDb = {
      tenderSequence: {
        upsert: vi
          .fn()
          .mockResolvedValueOnce({ year: 2026, lastNumber: 1 })
          .mockResolvedValueOnce({ year: 2026, lastNumber: 42 }),
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const code1 = await generateTenderCode(mockDb as any, 2026);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const code2 = await generateTenderCode(mockDb as any, 2026);

    expect(code1).toBe("KDH-2026-0001");
    expect(code2).toBe("KDH-2026-0042");
  });

  it("sorts assigned employee tasks with overdue items first, then earliest due date", () => {
    const sorted = sortTasksByUrgency([
      {
        id: "1",
        module: "09. Execution",
        tenderId: "t1",
        tenderCode: "KDH-2026-0001",
        workName: "Road",
        title: "Future task",
        dueDate: "2027-01-10T00:00:00.000Z",
        status: "IN_PROGRESS",
        isOverdue: false,
        href: "/tenders/t1",
      },
      {
        id: "2",
        module: "05. EMD Release",
        tenderId: "t2",
        tenderCode: "KDH-2026-0002",
        workName: "Drain",
        title: "Overdue task",
        dueDate: "2026-10-10T00:00:00.000Z",
        status: "FOLLOW_UP_REQUIRED",
        isOverdue: true,
        href: "/tenders/t2",
      },
    ]);
    expect(sorted[0].id).toBe("2");
    expect(sorted[1].id).toBe("1");
  });

  it("parses KDH Excel sheets where Row 1 is a merged title banner and Row 2 has headers", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("TENDER TO BE FILLED LIST");
    ws.addRow(["KDH | TENDER TO BE FILLED LIST", "KDH | TENDER TO BE FILLED LIST"]);
    ws.addRow(["Tender ID", "Name of work"]);
    ws.addRow(["KDH-2026-0099", "Road Widening"]);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());

    const parsed = await parseExcelBuffer(buf);
    expect(parsed.headers).toEqual(["Tender ID", "Name of work"]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]["Tender ID"]).toBe("KDH-2026-0099");
  });
});
