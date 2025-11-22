#!/usr/bin/env node
/**
 * Script untuk reset password Super Admin atau membuat Super Admin baru
 *
 * Cara penggunaan:
 *   node scripts/reset-admin-password.js
 *
 * Atau dengan npm:
 *   npm run admin:reset
 */

import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { createInterface } from 'readline';

const prisma = new PrismaClient();

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (prompt) =>
  new Promise((resolve) => {
    rl.question(prompt, resolve);
  });

const generateSecurePassword = (length = 12) => {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

const listAdminUsers = async () => {
  const admins = await prisma.user.findMany({
    where: {
      role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN] },
    },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  return admins;
};

const resetPassword = async (userId, newPassword) => {
  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: userId },
    data: { password: hashedPassword },
  });
};

const createSuperAdmin = async (username, name, email, password) => {
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      username,
      name,
      email,
      password: hashedPassword,
      role: UserRole.SUPER_ADMIN,
    },
  });

  return user;
};

const main = async () => {
  console.log('\n========================================');
  console.log('   SUAKA - Admin Password Management   ');
  console.log('========================================\n');

  // List existing admin users
  const admins = await listAdminUsers();

  if (admins.length > 0) {
    console.log('Existing admin users:\n');
    console.log('No.  Username         Role          Name');
    console.log('---  ---------------  ------------  --------------------');
    admins.forEach((admin, index) => {
      const roleLabel = admin.role === UserRole.SUPER_ADMIN ? 'SUPER_ADMIN' : 'ADMIN';
      console.log(
        `${(index + 1).toString().padStart(2)}.  ${admin.username.padEnd(15)}  ${roleLabel.padEnd(12)}  ${admin.name || '-'}`
      );
    });
    console.log('');
  } else {
    console.log('No admin users found in database.\n');
  }

  console.log('Options:');
  console.log('  1. Reset password for existing user');
  console.log('  2. Create new Super Admin');
  console.log('  3. Exit\n');

  const choice = await question('Select option (1-3): ');

  switch (choice.trim()) {
    case '1': {
      if (admins.length === 0) {
        console.log('\nNo users to reset. Please create a new Super Admin first.');
        break;
      }

      const userNum = await question(`Enter user number (1-${admins.length}): `);
      const userIndex = parseInt(userNum, 10) - 1;

      if (isNaN(userIndex) || userIndex < 0 || userIndex >= admins.length) {
        console.log('\nInvalid selection.');
        break;
      }

      const selectedUser = admins[userIndex];
      console.log(`\nResetting password for: ${selectedUser.username}`);

      const passwordChoice = await question('Generate random password? (y/n): ');
      let newPassword;

      if (passwordChoice.toLowerCase() === 'y') {
        newPassword = generateSecurePassword();
        console.log(`\nGenerated password: ${newPassword}`);
      } else {
        newPassword = await question('Enter new password (min 8 chars): ');
        if (newPassword.length < 8) {
          console.log('\nPassword too short. Minimum 8 characters required.');
          break;
        }
      }

      await resetPassword(selectedUser.id, newPassword);

      console.log('\n========================================');
      console.log('   Password Reset Successful!');
      console.log('========================================');
      console.log(`Username: ${selectedUser.username}`);
      console.log(`Password: ${newPassword}`);
      console.log('========================================');
      console.log('\nIMPORTANT: Save this password securely!');
      console.log('Change it immediately after first login.\n');
      break;
    }

    case '2': {
      console.log('\nCreate New Super Admin\n');

      const username = await question('Username: ');
      if (!username || username.length < 3) {
        console.log('Username must be at least 3 characters.');
        break;
      }

      // Check if username exists
      const existing = await prisma.user.findUnique({ where: { username } });
      if (existing) {
        console.log('\nUsername already exists. Choose a different username.');
        break;
      }

      const name = await question('Full Name: ');
      const email = await question('Email: ');

      const passwordChoice = await question('Generate random password? (y/n): ');
      let password;

      if (passwordChoice.toLowerCase() === 'y') {
        password = generateSecurePassword();
        console.log(`\nGenerated password: ${password}`);
      } else {
        password = await question('Enter password (min 8 chars): ');
        if (password.length < 8) {
          console.log('\nPassword too short. Minimum 8 characters required.');
          break;
        }
      }

      const newUser = await createSuperAdmin(username, name, email, password);

      console.log('\n========================================');
      console.log('   Super Admin Created Successfully!');
      console.log('========================================');
      console.log(`Username: ${newUser.username}`);
      console.log(`Password: ${password}`);
      console.log(`Email: ${newUser.email}`);
      console.log(`Role: SUPER_ADMIN`);
      console.log('========================================');
      console.log('\nIMPORTANT: Save these credentials securely!');
      console.log('Change password immediately after first login.\n');
      break;
    }

    case '3':
      console.log('\nExiting...\n');
      break;

    default:
      console.log('\nInvalid option.\n');
  }

  rl.close();
  await prisma.$disconnect();
};

main().catch(async (error) => {
  console.error('\nError:', error.message);
  rl.close();
  await prisma.$disconnect();
  process.exit(1);
});
