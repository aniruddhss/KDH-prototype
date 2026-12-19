import { NextRequest, NextResponse } from "next/server";
import { requirePermission, AuthorizationError } from "@/server/permissions/guard";
import { PERMISSIONS } from "@/server/permissions/rbac";
import { commitTenderImport } from "@/server/services/excel.service";

export async function POST(req: NextRequest) {
  try {
    const ctx = await requirePermission(PERMISSIONS.IMPORT_MANAGE);
    const body = await req.json();

    const result = await commitTenderImport(
      body.fileName,
      body.sheetName,
      body.rows,
      body.mapping,
      ctx.userId
    );

    return NextResponse.json({ job: result });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import commit failed" },
      { status: 400 }
    );
  }
}
