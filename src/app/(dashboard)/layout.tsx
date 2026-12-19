import { redirect } from "next/navigation";
import { requireAuth, AuthorizationError } from "@/server/permissions/guard";
import { prisma } from "@/lib/prisma";
import {
  PROTO_NOTIFICATIONS,
  withPrototypeFallback,
} from "@/lib/prototype-data";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let ctx;
  try {
    ctx = await requireAuth();
  } catch (err) {
    if (err instanceof AuthorizationError) {
      redirect("/login");
    }
    throw err;
  }

  const { data: notifications, isPrototype } = await withPrototypeFallback(
    async () => {
      const rows = await prisma.notification.findMany({
        where: { userId: ctx.userId },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          title: true,
          message: true,
          link: true,
          isRead: true,
          createdAt: true,
        },
      });
      return rows.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      }));
    },
    () => PROTO_NOTIFICATIONS
  );

  return (
    <AppShell
      user={{
        id: ctx.userId,
        name: ctx.name,
        email: ctx.email,
        roles: ctx.roles,
        permissions: Array.from(ctx.permissions),
      }}
      notifications={notifications}
      isPrototype={Boolean(ctx.isPrototype || isPrototype)}
    >
      {children}
    </AppShell>
  );
}
