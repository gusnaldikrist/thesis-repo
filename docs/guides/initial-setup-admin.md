# Panduan Setup Admin & User Management

**Sistem Thesis Repository - Initial Admin Setup**

Dokumentasi lengkap cara membuat akun admin pertama kali setelah deployment dan mengelola user.

---

## Daftar Isi

1. [Setup Admin Pertama Kali](#setup-admin-pertama-kali)
2. [Menggunakan Database Seeder](#menggunakan-database-seeder)
3. [Membuat Admin via SQL Manual](#membuat-admin-via-sql-manual)
4. [Menggunakan CLI Script](#menggunakan-cli-script)
5. [Reset Password Admin](#reset-password-admin)
6. [User Roles & Permissions](#user-roles--permissions)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

---

## Setup Admin Pertama Kali

Setelah deploy aplikasi, Anda perlu membuat akun admin pertama untuk bisa login ke sistem.

### Opsi 1: Database Seeder (Recommended)

**Paling mudah dan aman untuk development & testing**

> ⚠️ **CRITICAL SECURITY WARNING:**
> The default password `Admin123!@#` is **ONLY** for development and testing.
> **NEVER** use this in production environments.
> **MUST** be changed immediately after first login.
>
> For production, use Method 2 (Interactive CLI) to set a secure password from the start.

#### Step 1: Buat File Seeder

Create file `prisma/seed.js`:

```javascript
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Hash password
  const hashedPassword = await bcrypt.hash('Admin123!@#', 10);

  // Create super admin user
  const superAdmin = await prisma.user.upsert({
    where: { username: 'superadmin' },
    update: {},
    create: {
      username: 'superadmin',
      email: 'admin@example.com',
      password: hashedPassword,
      role: 'SUPER_ADMIN',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  });

  console.log('✅ Super Admin created:', {
    id: superAdmin.id,
    username: superAdmin.username,
    email: superAdmin.email,
    role: superAdmin.role
  });

  // Create regular admin user
  const regularAdmin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin2@example.com',
      password: hashedPassword,
      role: 'ADMIN',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  });

  console.log('✅ Regular Admin created:', {
    id: regularAdmin.id,
    username: regularAdmin.username,
    email: regularAdmin.email,
    role: regularAdmin.role
  });

  console.log('\n📝 Default Credentials:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Super Admin:');
  console.log('  Username: superadmin');
  console.log('  Password: Admin123!@#');
  console.log('  Email: admin@example.com');
  console.log('');
  console.log('Regular Admin:');
  console.log('  Username: admin');
  console.log('  Password: Admin123!@#');
  console.log('  Email: admin2@example.com');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\n⚠️  IMPORTANT: Change these passwords immediately after first login!');
  console.log('\n🔒 PRODUCTION SECURITY:');
  console.log('   - NEVER use these default passwords in production');
  console.log('   - Generate secure passwords: openssl rand -base64 32');
  console.log('   - Store credentials in a password manager');
  console.log('   - Enable HTTPS and secure cookies');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

#### Step 2: Update package.json

Add seed script ke `package.json`:

```json
{
  "scripts": {
    "dev": "node server.js",
    "start": "node server.js",
    "seed": "node prisma/seed.js",
    "seed:prod": "NODE_ENV=production node prisma/seed.js"
  },
  "prisma": {
    "seed": "node prisma/seed.js"
  }
}
```

#### Step 3: Jalankan Seeder

**Development:**
```bash
npm run seed
```

**Production:**
```bash
npm run seed:prod
```

**Expected Output:**
```
Starting seed...
✅ Super Admin created: {
  id: '1',
  username: 'superadmin',
  email: 'admin@example.com',
  role: 'SUPER_ADMIN'
}
✅ Regular Admin created: {
  id: '2',
  username: 'admin',
  email: 'admin2@example.com',
  role: 'ADMIN'
}

📝 Default Credentials:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Super Admin:
  Username: superadmin
  Password: Admin123!@#
  Email: admin@example.com

Regular Admin:
  Username: admin
  Password: Admin123!@#
  Email: admin2@example.com
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚠️  IMPORTANT: Change these passwords immediately after first login!
```

#### Step 4: Login & Ganti Password

1. Navigate to `https://your-domain.com/auth/login`
2. Login dengan credentials di atas
3. **SEGERA ganti password** di `/admin/profile` atau `/admin/settings`

---

### Opsi 2: CLI Script (Recommended for Production)

**Untuk production, buat script interaktif yang lebih aman**

#### Create file `scripts/create-admin.js`:

```javascript
#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const readline = require('readline');

const prisma = new PrismaClient();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

function validatePassword(password) {
  if (password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number';
  }
  if (!/[!@#$%^&*]/.test(password)) {
    return 'Password must contain at least one special character (!@#$%^&*)';
  }
  return null;
}

function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

async function createAdmin() {
  console.log('\n╔═══════════════════════════════════════════════╗');
  console.log('║     Create Admin User - Thesis Repository    ║');
  console.log('╚═══════════════════════════════════════════════╝\n');

  try {
    // Get username
    let username;
    while (true) {
      username = await question('Username: ');
      if (username.length < 3) {
        console.log('❌ Username must be at least 3 characters\n');
        continue;
      }

      // Check if username already exists
      const existing = await prisma.user.findUnique({
        where: { username }
      });

      if (existing) {
        console.log('❌ Username already exists\n');
        continue;
      }

      break;
    }

    // Get email
    let email;
    while (true) {
      email = await question('Email: ');
      if (!validateEmail(email)) {
        console.log('❌ Invalid email format\n');
        continue;
      }

      // Check if email already exists
      const existing = await prisma.user.findUnique({
        where: { email }
      });

      if (existing) {
        console.log('❌ Email already exists\n');
        continue;
      }

      break;
    }

    // Get password
    let password;
    while (true) {
      password = await question('Password (hidden): ');
      const passwordError = validatePassword(password);

      if (passwordError) {
        console.log(`❌ ${passwordError}\n`);
        console.log('Password requirements:');
        console.log('  - At least 8 characters');
        console.log('  - One uppercase letter');
        console.log('  - One lowercase letter');
        console.log('  - One number');
        console.log('  - One special character (!@#$%^&*)\n');
        continue;
      }

      const confirmPassword = await question('Confirm Password: ');
      if (password !== confirmPassword) {
        console.log('❌ Passwords do not match\n');
        continue;
      }

      break;
    }

    // Get role
    let role;
    while (true) {
      console.log('\nSelect Role:');
      console.log('  1. SUPER_ADMIN (Full access, can manage other admins)');
      console.log('  2. ADMIN (Can manage theses and master data)');
      const roleChoice = await question('Choice (1 or 2): ');

      if (roleChoice === '1') {
        role = 'SUPER_ADMIN';
        break;
      } else if (roleChoice === '2') {
        role = 'ADMIN';
        break;
      } else {
        console.log('❌ Invalid choice\n');
      }
    }

    // Confirmation
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Please confirm the following details:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Username: ${username}`);
    console.log(`Email: ${email}`);
    console.log(`Role: ${role}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const confirm = await question('Create this user? (yes/no): ');

    if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
      console.log('\n❌ User creation cancelled.');
      rl.close();
      await prisma.$disconnect();
      return;
    }

    // Hash password
    console.log('\n⏳ Creating user...');
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        role,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });

    console.log('\n✅ Admin user created successfully!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('User Details:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`ID: ${user.id}`);
    console.log(`Username: ${user.username}`);
    console.log(`Email: ${user.email}`);
    console.log(`Role: ${user.role}`);
    console.log(`Created: ${user.createdAt}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('You can now login at: https://your-domain.com/auth/login\n');

  } catch (error) {
    console.error('\n❌ Error creating admin user:', error.message);
    process.exit(1);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

// Run the script
createAdmin();
```

#### Make it executable:

```bash
chmod +x scripts/create-admin.js
```

#### Add to package.json:

```json
{
  "scripts": {
    "create-admin": "node scripts/create-admin.js"
  }
}
```

#### Run it:

```bash
npm run create-admin
```

**Interactive Example:**
```
╔═══════════════════════════════════════════════╗
║     Create Admin User - Thesis Repository    ║
╚═══════════════════════════════════════════════╝

Username: admin
Email: admin@university.edu
Password (hidden): SecurePass123!
Confirm Password: SecurePass123!

Select Role:
  1. SUPER_ADMIN (Full access, can manage other admins)
  2. ADMIN (Can manage theses and master data)
Choice (1 or 2): 1

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Please confirm the following details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Username: admin
Email: admin@university.edu
Role: SUPER_ADMIN
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Create this user? (yes/no): yes

⏳ Creating user...

✅ Admin user created successfully!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
User Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ID: 1
Username: admin
Email: admin@university.edu
Role: SUPER_ADMIN
Created: 2025-11-18T10:30:00.000Z
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You can now login at: https://your-domain.com/auth/login
```

---

### Opsi 3: SQL Manual (Advanced Users)

**Untuk akses direct ke database**

#### Step 1: Generate Password Hash

Buat file `scripts/hash-password.js`:

```javascript
const bcrypt = require('bcrypt');

const password = process.argv[2] || 'Admin123!@#';

bcrypt.hash(password, 10, (err, hash) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Password Hash Generator');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`Password: ${password}`);
  console.log(`Hash: ${hash}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
});
```

**Generate hash:**
```bash
node scripts/hash-password.js "YourSecurePassword123!"
```

**Output:**
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Password Hash Generator
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Password: YourSecurePassword123!
Hash: $2b$10$abcd1234...xyz7890
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

#### Step 2: Connect to Database

**Via psql:**
```bash
psql -U thesis_user -d thesis_db -h localhost
```

**Via database GUI:**
- pgAdmin
- DBeaver
- TablePlus

#### Step 3: Insert Admin User

```sql
-- Insert Super Admin
INSERT INTO users (id, username, email, password, role, "isActive", "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'superadmin',
  'admin@university.edu',
  '$2b$10$abcd1234...xyz7890',  -- Your hashed password from step 1
  'SUPER_ADMIN',
  true,
  NOW(),
  NOW()
);

-- Verify creation
SELECT id, username, email, role, "isActive", "createdAt"
FROM users
WHERE username = 'superadmin';
```

**Expected Output:**
```
                  id                  |  username   |        email         |     role     | isActive |       createdAt
--------------------------------------+-------------+----------------------+--------------+----------+------------------------
 a1b2c3d4-e5f6-7890-abcd-ef1234567890 | superadmin  | admin@university.edu | SUPER_ADMIN  | t        | 2025-11-18 10:30:00
```

---

### Opsi 4: Via Environment Variables (Deployment)

**Untuk otomatis create admin saat first deploy**

#### Create file `scripts/init-admin.js`:

```javascript
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function initAdmin() {
  // Check if admin already exists
  const adminCount = await prisma.user.count();

  if (adminCount > 0) {
    console.log('⚠️  Admin users already exist. Skipping initialization.');
    return;
  }

  // Get credentials from environment variables
  const username = process.env.ADMIN_USERNAME || 'admin';
  const email = process.env.ADMIN_EMAIL || 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    console.error('❌ ADMIN_PASSWORD environment variable is required!');
    process.exit(1);
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create admin
  const admin = await prisma.user.create({
    data: {
      username,
      email,
      password: hashedPassword,
      role: 'SUPER_ADMIN',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  });

  console.log('✅ Admin user initialized:', {
    id: admin.id,
    username: admin.username,
    email: admin.email,
    role: admin.role
  });
}

initAdmin()
  .catch((e) => {
    console.error('❌ Init error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

#### Add to package.json:

```json
{
  "scripts": {
    "init-admin": "node scripts/init-admin.js",
    "postinstall": "npx prisma generate && npm run init-admin"
  }
}
```

#### Set environment variables:

**Development (.env):**
```env
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@university.edu
ADMIN_PASSWORD=SecurePassword123!
```

**Production (Vercel/Railway/Render):**
```bash
# Set via platform dashboard or CLI
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@university.edu
ADMIN_PASSWORD=<your-secure-password>
```

**Run manually:**
```bash
npm run init-admin
```

---

## Reset Password Admin

### Method 1: Via Database (Forgot Password)

Jika lupa password dan tidak ada email recovery:

#### Step 1: Generate new password hash

```bash
node scripts/hash-password.js "NewSecurePassword123!"
```

#### Step 2: Update database

```sql
-- Update password for specific user
UPDATE users
SET
  password = '$2b$10$NEW_HASH_HERE',
  "updatedAt" = NOW()
WHERE username = 'admin';

-- Verify update
SELECT username, "updatedAt" FROM users WHERE username = 'admin';
```

### Method 2: Via Reset Script

Create `scripts/reset-password.js`:

```javascript
#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const readline = require('readline');

const prisma = new PrismaClient();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function resetPassword() {
  console.log('\n╔═══════════════════════════════════════════════╗');
  console.log('║       Reset Admin Password - Thesis Repo     ║');
  console.log('╚═══════════════════════════════════════════════╝\n');

  try {
    const username = await question('Enter username: ');

    // Find user
    const user = await prisma.user.findUnique({
      where: { username }
    });

    if (!user) {
      console.log(`\n❌ User '${username}' not found.`);
      rl.close();
      await prisma.$disconnect();
      return;
    }

    console.log(`\n✅ User found: ${user.email} (${user.role})`);

    let newPassword;
    while (true) {
      newPassword = await question('\nEnter new password: ');

      if (newPassword.length < 8) {
        console.log('❌ Password must be at least 8 characters');
        continue;
      }

      const confirmPassword = await question('Confirm new password: ');

      if (newPassword !== confirmPassword) {
        console.log('❌ Passwords do not match');
        continue;
      }

      break;
    }

    const confirm = await question('\nReset password? (yes/no): ');

    if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
      console.log('\n❌ Password reset cancelled.');
      rl.close();
      await prisma.$disconnect();
      return;
    }

    // Hash new password
    console.log('\n⏳ Updating password...');
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user
    await prisma.user.update({
      where: { username },
      data: {
        password: hashedPassword,
        updatedAt: new Date()
      }
    });

    console.log('\n✅ Password reset successfully!');
    console.log(`You can now login with username: ${username}\n`);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

resetPassword();
```

**Add to package.json:**
```json
{
  "scripts": {
    "reset-password": "node scripts/reset-password.js"
  }
}
```

**Run it:**
```bash
npm run reset-password
```

---

## User Roles & Permissions

### Role Definitions

| Role | Permissions | Description |
|------|-------------|-------------|
| **SUPER_ADMIN** | All permissions | Can manage users, system settings, all theses, master data |
| **ADMIN** | Limited permissions | Can manage theses and master data, cannot manage users or critical settings |
| **USER** | Read-only (future) | Can only view public theses (if implementing public user registration) |

### Permission Matrix

| Feature | SUPER_ADMIN | ADMIN | USER |
|---------|-------------|-------|------|
| View Dashboard | ✅ | ✅ | ❌ |
| Add/Edit/Delete Theses | ✅ | ✅ | ❌ |
| Manage Advisors | ✅ | ✅ | ❌ |
| Manage Examiners | ✅ | ✅ | ❌ |
| Manage Study Programs | ✅ | ✅ | ❌ |
| View Statistics | ✅ | ✅ | ✅ |
| Manage System Settings | ✅ | ❌ | ❌ |
| Manage Users | ✅ | ❌ | ❌ |
| Access Restricted Theses | ✅ | ✅ | ❌ |
| Download All Theses | ✅ | ✅ | ❌ |

### Implementing Role Checks in Code

**Middleware example:**

```javascript
// middleware/checkRole.js

function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.session.userId) {
      return res.redirect('/auth/login');
    }

    const userRole = req.session.userRole;

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).render('error/403', {
        message: 'You do not have permission to access this page'
      });
    }

    next();
  };
}

module.exports = { requireRole };
```

**Usage in routes:**

```javascript
const { requireRole } = require('../middleware/checkRole');

// Only SUPER_ADMIN can access
router.get('/admin/users',
  requireRole(['SUPER_ADMIN']),
  userController.list
);

// Both SUPER_ADMIN and ADMIN can access
router.get('/admin/theses',
  requireRole(['SUPER_ADMIN', 'ADMIN']),
  thesisController.list
);
```

---

## Best Practices

### 1. Password Security

**Strong Password Requirements:**
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character (!@#$%^&*)

**Example strong passwords:**
```
SecureThesis2025!
Admin@Repo#2025
University$Pass123
```

**DON'T use:**
- admin123
- password
- 12345678
- username sebagai password
- Default passwords in production

### 2. Secure Credential Storage

**Use Password Manager:**
- 1Password
- LastPass
- Bitwarden
- KeePass

**Document credentials securely:**
```
# NOT IN GIT! Store in password manager
Production Admin Credentials:
  Username: admin
  Password: [stored in 1Password]
  Email: admin@university.edu
  Created: 2025-11-18
  Last Changed: 2025-11-18
```

### 3. Environment-Specific Credentials

**Development:**
```env
# .env.development (OK to use simple password)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=Admin123!
```

**Production:**
```env
# .env.production (USE STRONG PASSWORD!)
ADMIN_USERNAME=prodadmin
ADMIN_PASSWORD=<generated-strong-password-32-chars>
```

**Generate secure password:**
```bash
# Using openssl
openssl rand -base64 32

# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 4. Multi-Admin Setup

**Recommended for production:**

- **Super Admin** (1 account): Emergency access only
- **Primary Admin** (1-2 accounts): Day-to-day operations
- **Department Admins** (multiple): Department-specific management

**Example:**
```javascript
// Create multiple admins with different responsibilities

// Super Admin (emergency only)
superadmin@university.edu - SUPER_ADMIN

// Primary Admins (daily operations)
admin.library@university.edu - ADMIN
admin.graduate@university.edu - ADMIN

// Department-specific (if needed)
admin.cs@university.edu - ADMIN
admin.is@university.edu - ADMIN
```

### 5. Audit Trail

**Log admin actions:**

```javascript
// Create audit log table
model AuditLog {
  id        String   @id @default(uuid())
  userId    String
  action    String   // 'CREATE_USER', 'UPDATE_THESIS', etc.
  resource  String   // 'User', 'Thesis', etc.
  resourceId String?
  details   Json?
  ipAddress String?
  createdAt DateTime @default(now())

  user      User     @relation(fields: [userId], references: [id])
}
```

**Log admin creation:**

```javascript
await prisma.auditLog.create({
  data: {
    userId: req.session.userId,
    action: 'CREATE_USER',
    resource: 'User',
    resourceId: newUser.id,
    details: {
      username: newUser.username,
      role: newUser.role
    },
    ipAddress: req.ip
  }
});
```

### 6. Regular Password Rotation

**Enforce password changes:**

```javascript
// Add to User model
model User {
  // ... existing fields
  passwordChangedAt DateTime?
  passwordExpiresAt DateTime?
}
```

**Check password age on login:**

```javascript
const passwordAge = Date.now() - user.passwordChangedAt.getTime();
const ninetyDays = 90 * 24 * 60 * 60 * 1000;

if (passwordAge > ninetyDays) {
  return res.render('auth/force-password-change', {
    message: 'Your password has expired. Please change it.'
  });
}
```

---

## Troubleshooting

### Issue 1: Can't Login After Creating Admin

**Check:**
```sql
-- Verify user exists
SELECT * FROM users WHERE username = 'admin';

-- Check if user is active
SELECT username, "isActive" FROM users;

-- Verify password is hashed (should start with $2b$)
SELECT username, LEFT(password, 10) as password_hash FROM users;
```

**Solution:**
```sql
-- Activate user if inactive
UPDATE users SET "isActive" = true WHERE username = 'admin';
```

### Issue 2: Password Hash Not Working

**Problem:** Password hash doesn't match

**Solution:** Generate fresh hash
```bash
node scripts/hash-password.js "YourPassword123!"
```

Then update:
```sql
UPDATE users
SET password = '$2b$10$YOUR_NEW_HASH_HERE'
WHERE username = 'admin';
```

### Issue 3: "User Not Found" Error

**Check database connection:**
```bash
# Test database connection
npx prisma studio

# Or via psql
psql -U thesis_user -d thesis_db -h localhost
```

**Verify Prisma Client:**
```bash
npx prisma generate
npx prisma db pull
```

### Issue 4: Multiple Admins Exist, Which One to Use?

**List all admins:**
```sql
SELECT id, username, email, role, "isActive", "createdAt"
FROM users
ORDER BY "createdAt" ASC;
```

**Disable old admins:**
```sql
UPDATE users
SET "isActive" = false
WHERE username = 'oldadmin';
```

### Issue 5: Locked Out (No Admin Access)

**Emergency access via database:**

1. **Generate new password hash:**
   ```bash
   node scripts/hash-password.js "EmergencyPass123!"
   ```

2. **Create emergency admin via SQL:**
   ```sql
   INSERT INTO users (id, username, email, password, role, "isActive", "createdAt", "updatedAt")
   VALUES (
     gen_random_uuid(),
     'emergency',
     'emergency@localhost',
     '$2b$10$YOUR_HASH_HERE',
     'SUPER_ADMIN',
     true,
     NOW(),
     NOW()
   );
   ```

3. **Login with emergency account**

4. **Reset original admin password**

5. **Delete emergency account:**
   ```sql
   DELETE FROM users WHERE username = 'emergency';
   ```

---

## Quick Reference

### Default Development Credentials

**After running seed:**
```
Username: superadmin
Password: Admin123!@#
Email: admin@example.com
Role: SUPER_ADMIN
```

### Common Commands

```bash
# Create admin (interactive)
npm run create-admin

# Seed database with default admin
npm run seed

# Reset password (interactive)
npm run reset-password

# Generate password hash
node scripts/hash-password.js "YourPassword"

# List all users (via Prisma Studio)
npx prisma studio
```

### SQL Quick Queries

```sql
-- List all admins
SELECT username, email, role, "isActive" FROM users;

-- Count users by role
SELECT role, COUNT(*) FROM users GROUP BY role;

-- Find specific user
SELECT * FROM users WHERE username = 'admin';

-- Update password
UPDATE users SET password = '$2b$10$...' WHERE username = 'admin';

-- Activate user
UPDATE users SET "isActive" = true WHERE username = 'admin';

-- Delete user
DELETE FROM users WHERE username = 'testuser';
```

---

## Deployment Checklist

### Before First Deploy:

- [ ] Decide on admin credentials (strong password)
- [ ] Store credentials in password manager
- [ ] Set up environment variables (if using auto-init)
- [ ] Prepare database seeder OR create-admin script

### After Deploy:

- [ ] Run migration: `npx prisma migrate deploy`
- [ ] Create admin user (choose one method)
- [ ] Test login
- [ ] Change default password (if used seed)
- [ ] Verify role permissions
- [ ] Document admin credentials securely
- [ ] Set up backup admin account
- [ ] Enable audit logging (optional)

---

## Security Recommendations

### Production Environment:

1. **✅ Use strong passwords** (min 16 chars with special chars)
2. **✅ Store credentials in password manager**, not in git
3. **✅ Enable HTTPS** (Let's Encrypt)
4. **✅ Use environment variables** for sensitive data
5. **✅ Implement rate limiting** on login endpoint
6. **✅ Add CAPTCHA** after failed login attempts (optional)
7. **✅ Enable audit logging** for admin actions
8. **✅ Regular password rotation** (every 90 days)
9. **✅ Multi-factor authentication** (future enhancement)
10. **✅ IP whitelisting** for admin panel (optional)

---

## Support

**Questions?**
Email: gusnaldikrist@gmail.com

**Issues:**
GitHub: https://github.com/your-username/thesis-repo/issues

---

**Last Updated:** November 2025
**Version:** 1.0
