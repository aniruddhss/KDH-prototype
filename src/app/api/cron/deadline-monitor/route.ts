import { NextRequest, NextResponse } from "next/server";
import { runDeadlineMonitor } from "@/server/services/notification.service";

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await runDeadlineMonitor();
  return NextResponse.json(summary);
}
