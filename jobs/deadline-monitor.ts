import { runDeadlineMonitor } from "../src/server/services/notification.service";
import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("[KDH Worker] Running deadline monitor...");
  const result = await runDeadlineMonitor();
  console.log("[KDH Worker] Result:", JSON.stringify(result));
}

main()
  .catch((err) => {
    console.error("[KDH Worker] Fatal error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
