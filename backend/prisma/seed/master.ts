import type { PrismaClient } from '../../src/generated/prisma/client';

const COURIERS = [
  { code: 'JNE', name: 'JNE' },
  { code: 'JNT', name: 'J&T Express' },
  { code: 'SICEPAT', name: 'SiCepat' },
  { code: 'ANTERAJA', name: 'AnterAja' },
  { code: 'NINJA', name: 'Ninja Xpress' },
  { code: 'GOSEND', name: 'GoSend', isInstant: true },
  { code: 'GRABEXPRESS', name: 'GrabExpress', isInstant: true },
];

const ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Admin', permissions: ['*'] },
  { code: 'CATALOG_ADMIN', name: 'Catalog Admin', permissions: ['product.read', 'product.write'] },
  { code: 'ORDER_ADMIN', name: 'Order Admin', permissions: ['order.read', 'order.cancel'] },
  { code: 'PROMO_ADMIN', name: 'Promo Admin', permissions: ['promo.write'] },
  { code: 'CS_AGENT', name: 'Customer Service', permissions: ['order.read', 'customer.read'] },
  { code: 'FINANCE', name: 'Finance', permissions: ['finance.read', 'refund.approve'] },
  { code: 'CUSTOMER', name: 'Customer', permissions: [] },
];

const PERMISSIONS = [
  { code: 'product.read', description: 'View products' },
  { code: 'product.write', description: 'Create and edit products' },
  { code: 'order.read', description: 'View orders' },
  { code: 'order.cancel', description: 'Cancel orders' },
  { code: 'customer.read', description: 'View customer data' },
  { code: 'promo.write', description: 'Manage vouchers and promotions' },
  { code: 'finance.read', description: 'View financial reports' },
  { code: 'refund.approve', description: 'Approve refunds' },
];

const ATTRIBUTES = [
  {
    key: 'ram_gb',
    label: 'RAM',
    valueType: 'NUMBER' as const,
    unit: 'GB',
    isFilterable: true,
    sortOrder: 1,
  },
  {
    key: 'battery_mah',
    label: 'Kapasitas Baterai',
    valueType: 'NUMBER' as const,
    unit: 'mAh',
    isFilterable: true,
    sortOrder: 2,
  },
];

// Upserts keep existing rows untouched, so re-running the seed does not overwrite admin edits.
export async function seedMasterData(prisma: PrismaClient): Promise<void> {
  for (const courier of COURIERS) {
    await prisma.courier.upsert({
      where: { code: courier.code },
      update: {},
      create: { isInstant: false, ...courier },
    });
  }

  for (const attribute of ATTRIBUTES) {
    await prisma.attributeDefinition.upsert({
      where: { key: attribute.key },
      update: {},
      create: attribute,
    });
  }

  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: {},
      create: permission,
    });
  }

  const storedPermissions = await prisma.permission.findMany({ select: { id: true, code: true } });
  const permissionIdsByCode = new Map(storedPermissions.map((p) => [p.code, p.id]));
  const allPermissionIds = storedPermissions.map((p) => p.id);

  for (const role of ROLES) {
    const stored = await prisma.role.upsert({
      where: { code: role.code },
      update: {},
      create: { code: role.code, name: role.name },
    });

    const permissionIds = role.permissions.includes('*')
      ? allPermissionIds
      : role.permissions.map((code) => {
          const id = permissionIdsByCode.get(code);
          if (!id) throw new Error(`Unknown permission ${code} for role ${role.code}`);
          return id;
        });

    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId: stored.id, permissionId })),
      skipDuplicates: true,
    });
  }
}
