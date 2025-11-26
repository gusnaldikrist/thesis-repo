import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seedResearchMethods() {
  const defaults = [
    { code: 'QUALITATIVE', name: 'Kualitatif', nameEn: 'Qualitative', isDefault: true, sortOrder: 10 },
    { code: 'QUANTITATIVE', name: 'Kuantitatif', nameEn: 'Quantitative', isDefault: true, sortOrder: 20 },
    { code: 'MIX_METHOD', name: 'Mix-Method', nameEn: 'Mixed Method', isDefault: true, sortOrder: 30 },
  ];

  for (const method of defaults) {
    await prisma.researchMethod.upsert({
      where: { code: method.code },
      update: {},
      create: method,
    });
  }
}

async function seedSuperAdmin() {
  const defaultPassword = process.env.SUPERADMIN_DEFAULT_PASSWORD || 'ChangeMe123!SuperSecure';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  await prisma.user.upsert({
    where: { username: 'superadmin' },
    update: {
      password: passwordHash,
      isActive: true,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      email: null,
    },
    create: {
      username: 'superadmin',
      password: passwordHash,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      email: null,
      isActive: true,
    },
  });

  return defaultPassword;
}

async function main() {
  console.log('[seed] Seeding minimal defaults (research methods + super admin)...\n');

  await seedResearchMethods();
  console.log('  • Research methods ensured (QUALITATIVE, QUANTITATIVE, MIX_METHOD)');

  const superAdminPassword = await seedSuperAdmin();
  console.log('  • Super admin account ready (username: superadmin)');
  console.log('    > Default password:', superAdminPassword);
  console.log('    > Please change it immediately after login.\n');

  console.log('[seed] Minimal seed completed.');
}

main()
  .catch((error) => {
    console.error('[seed] Failed to seed minimal defaults:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
