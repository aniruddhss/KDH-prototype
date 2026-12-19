import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { daysUntil } from "@/lib/utils";
import {
  DeliveryChannel,
  DeliveryStatus,
  NotificationEventType,
  SDStatus,
  TenderStatus,
  ThreeAStatus,
  WorkOrderStatus,
  BillPaymentStatus,
} from "@prisma/client";

export interface CreateNotificationInput {
  userId: string;
  tenderId?: string | null;
  eventType: NotificationEventType;
  title: string;
  message: string;
  link?: string | null;
  dedupeKey?: string;
}

/**
 * Creates an in-app notification (with deduplication) and attempts email
 * delivery if enabled in user preferences. Email failures are logged and never
 * throw or block business operations.
 */
export async function dispatchNotification(input: CreateNotificationInput) {
  try {
    if (input.dedupeKey) {
      const existing = await prisma.notification.findUnique({
        where: { dedupeKey: input.dedupeKey },
      });
      if (existing) return existing;
    }

    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      include: {
        notificationPreferences: {
          where: { eventType: input.eventType },
        },
      },
    });

    if (!user || !user.isActive) return null;

    const pref = user.notificationPreferences[0];
    const inAppEnabled = pref ? pref.inAppEnabled : true;
    const emailEnabled = pref ? pref.emailEnabled : true;

    if (!inAppEnabled && !emailEnabled) return null;

    const notification = await prisma.notification.create({
      data: {
        userId: user.id,
        tenderId: input.tenderId ?? null,
        eventType: input.eventType,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
        dedupeKey: input.dedupeKey,
      },
    });

    if (inAppEnabled) {
      await prisma.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          channel: DeliveryChannel.IN_APP,
          status: DeliveryStatus.SENT,
          recipient: user.id,
          sentAt: new Date(),
        },
      });
    }

    if (emailEnabled) {
      const emailResult = await sendEmail({
        to: user.email,
        subject: `[KDH PROJECT] ${input.title}`,
        text: `${input.message}${input.link ? `\n\nOpen: ${input.link}` : ""}`,
      });

      await prisma.notificationDelivery.create({
        data: {
          notificationId: notification.id,
          channel: DeliveryChannel.EMAIL,
          status: emailResult.success ? DeliveryStatus.SENT : DeliveryStatus.FAILED,
          recipient: user.email,
          errorMessage: emailResult.error ?? null,
          sentAt: emailResult.success ? new Date() : null,
        },
      });
    }

    return notification;
  } catch (err) {
    console.error("Notification dispatch error (non-blocking):", err);
    return null;
  }
}

/**
 * Scheduled deadline monitor: checks upcoming tender deadlines, SD expiries,
 * overdue Work Orders, overdue 3A activities, and overdue bills.
 */
export async function runDeadlineMonitor() {
  const todayKey = new Date().toISOString().slice(0, 10);
  const thresholds = new Set([7, 3, 1, 0]);
  let createdCount = 0;

  const activeUsers = await prisma.user.findMany({
    where: { isActive: true },
    include: { roles: { include: { role: true } } },
  });

  const managementUsers = activeUsers.filter((u) =>
    u.roles.some((r) => r.role.code === "ADMIN" || r.role.code === "MANAGEMENT")
  );

  // 1. Tender submission deadlines
  const activeTenders = await prisma.tender.findMany({
    where: {
      isArchived: false,
      status: { in: [TenderStatus.ACTIVE, TenderStatus.DRAFT] },
    },
  });

  for (const t of activeTenders) {
    const days = daysUntil(t.submissionLastDate);
    if (days !== null && (thresholds.has(days) || days < 0)) {
      for (const u of managementUsers) {
        const res = await dispatchNotification({
          userId: u.id,
          tenderId: t.id,
          eventType: NotificationEventType.TENDER_DEADLINE_APPROACHING,
          title:
            days < 0
              ? `Tender Deadline Passed: ${t.tenderCode}`
              : `Tender Deadline in ${days} day(s): ${t.tenderCode}`,
          message: `${t.workName} (${t.tenderCode}) submission deadline is ${t.submissionLastDate.toDateString()}.`,
          link: `/tenders/${t.id}`,
          dedupeKey: `tender-deadline:${t.id}:${u.id}:${todayKey}`,
        });
        if (res) createdCount++;
      }
    }
  }

  // 2. Security Deposit expiry alerts
  const sds = await prisma.securityDeposit.findMany({
    where: {
      status: { in: [SDStatus.SUBMITTED, SDStatus.ACKNOWLEDGED] },
      validityDate: { not: null },
    },
    include: { tender: true },
  });

  for (const sd of sds) {
    const days = daysUntil(sd.validityDate);
    if (days !== null && days <= 30) {
      const targetUserId = sd.responsibleUserId ?? managementUsers[0]?.id;
      if (targetUserId) {
        const res = await dispatchNotification({
          userId: targetUserId,
          tenderId: sd.tenderId,
          eventType: NotificationEventType.SD_EXPIRY_APPROACHING,
          title: `SD Expiry Alert: ${sd.tender.tenderCode}`,
          message: `Security Deposit ${sd.sdCode} expires in ${days} day(s).`,
          link: `/tenders/${sd.tenderId}`,
          dedupeKey: `sd-expiry:${sd.id}:${targetUserId}:${todayKey}`,
        });
        if (res) createdCount++;
      }
    }
  }

  // 3. Overdue Work Orders
  const wos = await prisma.workOrder.findMany({
    where: {
      status: { in: [WorkOrderStatus.AWAITED, WorkOrderStatus.FOLLOW_UP_REQUIRED] },
      expectedWorkOrderDate: { not: null },
    },
    include: { tender: true },
  });

  for (const wo of wos) {
    const days = daysUntil(wo.expectedWorkOrderDate);
    if (days !== null && days < 0) {
      const targetUserId = wo.responsibleUserId ?? managementUsers[0]?.id;
      if (targetUserId) {
        const res = await dispatchNotification({
          userId: targetUserId,
          tenderId: wo.tenderId,
          eventType: NotificationEventType.WORK_ORDER_OVERDUE,
          title: `Work Order Overdue: ${wo.tender.tenderCode}`,
          message: `Expected Work Order date passed ${Math.abs(days)} day(s) ago.`,
          link: `/tenders/${wo.tenderId}`,
          dedupeKey: `wo-overdue:${wo.id}:${targetUserId}:${todayKey}`,
        });
        if (res) createdCount++;
      }
    }
  }

  // 4. Overdue 3A activities
  const threeAs = await prisma.threeAActivity.findMany({
    where: {
      status: {
        in: [
          ThreeAStatus.PENDING,
          ThreeAStatus.IN_PREPARATION,
          ThreeAStatus.AWAITING_INFORMATION,
        ],
      },
      dueDate: { not: null },
    },
    include: { tender: true },
  });

  for (const item of threeAs) {
    const days = daysUntil(item.dueDate);
    if (days !== null && days < 0) {
      const targetUserId = item.responsibleUserId ?? managementUsers[0]?.id;
      if (targetUserId) {
        const res = await dispatchNotification({
          userId: targetUserId,
          tenderId: item.tenderId,
          eventType: NotificationEventType.THREE_A_OVERDUE,
          title: `3A Activity Overdue: ${item.tender.tenderCode}`,
          message: `3A activity "${item.requiredAction}" is overdue by ${Math.abs(days)} day(s).`,
          link: `/tenders/${item.tenderId}`,
          dedupeKey: `3a-overdue:${item.id}:${targetUserId}:${todayKey}`,
        });
        if (res) createdCount++;
      }
    }
  }

  // 5. Overdue Bills
  const bills = await prisma.bill.findMany({
    where: {
      paymentStatus: { in: [BillPaymentStatus.UNPAID, BillPaymentStatus.PARTIAL] },
      dueDate: { not: null },
    },
    include: { tender: true },
  });

  for (const bill of bills) {
    const days = daysUntil(bill.dueDate);
    if (days !== null && days < 0) {
      const targetUserId = bill.responsibleUserId ?? managementUsers[0]?.id;
      if (targetUserId) {
        const res = await dispatchNotification({
          userId: targetUserId,
          tenderId: bill.tenderId,
          eventType: NotificationEventType.BILL_OVERDUE,
          title: `Bill Overdue: ${bill.billNumber} (${bill.tender.tenderCode})`,
          message: `Bill ${bill.billNumber} is overdue by ${Math.abs(days)} day(s).`,
          link: `/tenders/${bill.tenderId}`,
          dedupeKey: `bill-overdue:${bill.id}:${targetUserId}:${todayKey}`,
        });
        if (res) createdCount++;
      }
    }
  }

  return { checkedAt: new Date().toISOString(), notificationsCreated: createdCount };
}
