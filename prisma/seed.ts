import { PrismaClient, RoleCode } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PERMISSIONS, ROLE_PERMISSION_MAP } from "../src/server/permissions/rbac";

const prisma = new PrismaClient();

const ROLE_DESCRIPTIONS: Record<RoleCode, { name: string; description: string }> = {
  ADMIN: {
    name: "Administrator",
    description: "Full system access including employee administration, settings, imports, and final closure approval.",
  },
  HEAD: {
    name: "Head of Operations",
    description: "Full operational and administrative authority across all tenders, financials, projects, and employee performance oversight.",
  },
  MANAGEMENT: {
    name: "Management",
    description: "Complete operational visibility across all tenders, financials, projects, reports, and closure approvals.",
  },
  TENDER_DEPT: {
    name: "Tender Department",
    description: "Create and manage tenders, EMD records, and tender results.",
  },
  ACCOUNTS_FINANCE: {
    name: "Accounts & Finance",
    description: "Manage EMD releases, Security Deposits, bills, payments, and financial reports.",
  },
  PROJECT_EXECUTION: {
    name: "Project & Execution Team",
    description: "Manage Work Orders, 3A documentation, project execution progress, and completion documents.",
  },
};

async function main() {
  console.log("Seeding KDH PROJECT database...");

  // 1. Permissions
  for (const code of Object.values(PERMISSIONS)) {
    const [moduleName] = code.split(":");
    await prisma.permission.upsert({
      where: { code },
      update: { module: moduleName },
      create: {
        code,
        name: code.replace(/[:_]/g, " ").toUpperCase(),
        module: moduleName,
      },
    });
  }

  // 2. Roles & RolePermissions
  const allPermissions = await prisma.permission.findMany();
  const permByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  for (const roleCode of Object.keys(ROLE_PERMISSION_MAP) as RoleCode[]) {
    const meta = ROLE_DESCRIPTIONS[roleCode];
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: { name: meta.name, description: meta.description },
      create: {
        code: roleCode,
        name: meta.name,
        description: meta.description,
      },
    });

    const codes = ROLE_PERMISSION_MAP[roleCode];
    for (const code of codes) {
      const permissionId = permByCode.get(code);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId,
        },
      });
    }
  }

  // 3. Default Departments
  const defaultDepartments = [
    { name: "Public Works Department (PWD)", code: "PWD" },
    { name: "Municipal Corporation", code: "MC" },
    { name: "Irrigation & Water Resources", code: "IWR" },
    { name: "Roads & Buildings", code: "R&B" },
    { name: "Electricity & Power", code: "ELEC" },
    { name: "Railways / Metro", code: "RAIL" },
  ];

  for (const dept of defaultDepartments) {
    await prisma.department.upsert({
      where: { name: dept.name },
      update: { code: dept.code },
      create: { name: dept.name, code: dept.code },
    });
  }

  // 4. Default System Settings
  const defaultSettings = [
    {
      key: "three_a_default_applicable",
      value: "true",
      description: "Whether Form 3A tracking is enabled by default for new L1 tenders.",
    },
    {
      key: "reminder_thresholds_days",
      value: "7,3,1,0",
      description: "Comma-separated days before due date to trigger deadline reminders.",
    },
    {
      key: "sd_expiry_alert_days",
      value: "30,15,7",
      description: "Days before Security Deposit expiry to send alerts.",
    },
  ];

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // 5. Initial Admin User
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@kdhproject.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "KDH System Admin",
      email: adminEmail,
      passwordHash,
      designation: "System Administrator",
      isActive: true,
    },
  });

  const adminRole = await prisma.role.findUnique({ where: { code: "ADMIN" } });
  if (adminRole) {
    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: adminUser.id,
          roleId: adminRole.id,
        },
      },
      update: {},
      create: {
        userId: adminUser.id,
        roleId: adminRole.id,
      },
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
