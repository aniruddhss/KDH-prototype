import { NextRequest, NextResponse } from "next/server";
import { requirePermission, AuthorizationError } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { parseExcelBuffer } from "@/server/services/excel.service";

export async function POST(req: NextRequest) {
  try {
    await requirePermission(PERMISSIONS.IMPORT_MANAGE);
    const formData = await req.formData();
    const file = formData.get("file");
    const sheetName = formData.get("sheetName")
      ? String(formData.get("sheetName"))
      : undefined;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Excel file is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const preview = await parseExcelBuffer(buffer, sheetName);

    return NextResponse.json({
      fileName: file.name,
      sheetNames: preview.sheetNames,
      headers: preview.headers,
      rows: preview.rows.slice(0, 500),
      totalRows: preview.rows.length,
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse Excel file" },
      { status: 400 }
    );
  }
}
