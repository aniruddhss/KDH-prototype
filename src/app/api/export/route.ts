import { NextRequest, NextResponse } from "next/server";
import { requirePermission, AuthorizationError } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import {
  generateExcelExport,
  type ExportModuleType,
} from "@/server/services/excel.service";

const VALID_TYPES = new Set<ExportModuleType>([
  "tenders",
  "emd",
  "emd-pending",
  "results",
  "emd-release",
  "security-deposits",
  "work-orders",
  "three-a",
  "execution",
  "bills",
  "complete",
]);

export async function GET(req: NextRequest) {
  try {
    const ctx = await requirePermission(PERMISSIONS.REPORTS_EXPORT);
    const typeParam = (req.nextUrl.searchParams.get("type") ??
      "tenders") as ExportModuleType;

    if (!VALID_TYPES.has(typeParam)) {
      return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
    }

    const { buffer, fileName } = await generateExcelExport(typeParam, ctx.userId);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
