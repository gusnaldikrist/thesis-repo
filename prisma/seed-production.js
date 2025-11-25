import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seedResearchMethods() {
  const defaults = [
    { code: 'QUALITATIVE', name: 'Kualitatif', nameEn: 'Qualitative', isDefault: true, sortOrder: 10 },
    { code: 'QUANTITATIVE', name: 'Kuantitatif', nameEn: 'Quantitative', isDefault: true, sortOrder: 20 },
    { code: 'MIX_METHOD', name: 'Mix-Method', nameEn: 'Mixed Method', isDefault: true, sortOrder: 30 },
  ];

  console.log('Creating default research methods...');
  for (const method of defaults) {
    await prisma.researchMethod.upsert({
      where: { code: method.code },
      update: {},
      create: method,
    });
  }
}

async function main() {
  console.log('🌱 Seeding production database...');

  // Seed research methods first
  await seedResearchMethods();

  // Create admin users
  console.log('Creating admin users...');
  const adminPassword = await bcrypt.hash('password', 10);

  // Super Admin
  await prisma.user.upsert({
    where: { username: 'superadmin' },
    update: {},
    create: {
      username: 'superadmin',
      password: adminPassword,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      email: 'superadmin@uniga.ac.id',
      isActive: true,
    },
  });

  // Admin
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: adminPassword,
      role: UserRole.ADMIN,
      name: 'Administrator',
      email: 'admin@uniga.ac.id',
      isActive: true,
    },
  });

  console.log('\n✅ Production seeding completed!');
  console.log('\n📊 Summary:');
  console.log('- Research Methods: 3 (Qualitative, Quantitative, Mix-Method)');
  console.log('- Admin Users: 2 (superadmin, admin)');
  console.log('\n🔐 Login credentials:');
  console.log('- Username: superadmin | Password: password');
  console.log('- Username: admin | Password: password');
  console.log('\n💡 Next steps:');
  console.log('1. Login to admin panel');
  console.log('2. Create faculties and departments');
  console.log('3. Add lecturers');
  console.log('4. Start uploading theses');
}

main()
  .catch((error) => {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
