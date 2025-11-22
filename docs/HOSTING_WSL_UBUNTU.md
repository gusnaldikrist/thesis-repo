# Tutorial Simulasi Hosting SUAKA di WSL Ubuntu (Windows)

Panduan lengkap untuk mensimulasikan deployment aplikasi SUAKA Thesis Repository di lingkungan Ubuntu melalui WSL (Windows Subsystem for Linux).

## Daftar Isi

1. [Persiapan WSL Ubuntu](#1-persiapan-wsl-ubuntu)
2. [Instalasi Dependencies](#2-instalasi-dependencies)
3. [Setup PostgreSQL](#3-setup-postgresql)
4. [Setup Aplikasi SUAKA](#4-setup-aplikasi-suaka)
5. [Konfigurasi Environment](#5-konfigurasi-environment)
6. [Menjalankan Aplikasi](#6-menjalankan-aplikasi)
7. [Setup PM2 (Process Manager)](#7-setup-pm2-process-manager)
8. [Setup Nginx (Reverse Proxy)](#8-setup-nginx-reverse-proxy)
9. [Akses dari Windows](#9-akses-dari-windows)
10. [Manajemen Super Admin](#10-manajemen-super-admin)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Persiapan WSL Ubuntu

### 1.1 Instalasi WSL (jika belum ada)

Buka PowerShell sebagai Administrator:

```powershell
# Install WSL dengan Ubuntu
wsl --install -d Ubuntu

# Atau jika WSL sudah terinstall, install Ubuntu saja
wsl --install -d Ubuntu-22.04
```

### 1.2 Setup User Ubuntu

Setelah instalasi selesai, buka Ubuntu dari Start Menu. Anda akan diminta membuat username dan password:

```
Enter new UNIX username: suaka
New password: ********
Retype new password: ********
```

### 1.3 Update Sistem

```bash
sudo apt update && sudo apt upgrade -y
```

---

## 2. Instalasi Dependencies

### 2.1 Install Node.js (via NVM - Recommended)

```bash
# Install NVM
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash

# Reload shell
source ~/.bashrc

# Install Node.js LTS
nvm install --lts

# Verifikasi instalasi
node -v  # Harus v20.x atau lebih baru
npm -v
```

### 2.2 Install Build Tools

```bash
sudo apt install -y build-essential git curl wget
```

---

## 3. Setup PostgreSQL

### 3.1 Install PostgreSQL

```bash
# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Start service
sudo service postgresql start

# Enable auto-start (opsional, untuk systemd)
sudo systemctl enable postgresql
```

### 3.2 Konfigurasi Database

```bash
# Masuk ke PostgreSQL sebagai user postgres
sudo -u postgres psql

# Di dalam psql shell, jalankan:
```

```sql
-- Buat user untuk aplikasi
CREATE USER suaka_user WITH PASSWORD 'suaka_password_123';

-- Buat database
CREATE DATABASE suaka_db OWNER suaka_user;

-- Berikan privileges
GRANT ALL PRIVILEGES ON DATABASE suaka_db TO suaka_user;

-- Keluar dari psql
\q
```

### 3.3 Test Koneksi Database

```bash
# Test koneksi (default port 5432)
psql -h localhost -U suaka_user -d suaka_db -c "SELECT 1;"
# Masukkan password: suaka_password_123

# Jika muncul error password padahal sudah benar, cek dulu port yang dipakai PostgreSQL:
sudo ss -ltnp | grep postgres

# Banyak instalasi WSL otomatis mengalihkan PostgreSQL ke port 5433.
# Bila hasilnya seperti "127.0.0.1:5433", ulangi tes koneksi dengan parameter -p 5433:
psql -h localhost -p 5433 -U suaka_user -d suaka_db -c "SELECT 1;"
```

Jangan lupa mencatat port yang aktif karena akan dipakai saat mengisi variabel `DATABASE_URL` di file `.env`.
```

---

## 4. Setup Aplikasi SUAKA

### 4.1 Clone Repository

```bash
# Buat direktori untuk aplikasi
mkdir -p ~/apps
cd ~/apps

# Clone repository (ganti dengan URL repository Anda)
git clone https://github.com/tristiadis/thesis-repo.git suaka

# Masuk ke direktori
cd suaka
```

### 4.2 Atau Copy dari Windows

Jika repository sudah ada di Windows:

```bash
# Akses file Windows dari WSL
# Path Windows C:\testing-repo\thesis-repo menjadi /mnt/c/testing-repo/thesis-repo

# Copy ke home directory WSL
cp -r /mnt/c/testing-repo/thesis-repo ~/apps/suaka
cd ~/apps/suaka
```

### 4.3 Install Dependencies

```bash
npm install
```

---

## 5. Konfigurasi Environment

### 5.1 Buat File .env

```bash
# Copy template environment
cp .env.example .env

# Edit file .env
nano .env
```

### 5.2 Isi Konfigurasi .env

```env
# Database
# Jika PostgreSQL berjalan di port lain (misal 5433), tinggal ubah bagian setelah localhost.
DATABASE_URL="postgresql://suaka_user:suaka_password_123@localhost:5432/suaka_db?schema=public"

# Application
NODE_ENV=production
PORT=3000

# Session
SESSION_SECRET=your-super-secret-session-key-change-this-in-production

# File Storage
UPLOAD_DIR=./storage
MAX_FILE_SIZE=52428800

# Logging
LOG_LEVEL=info
```

Simpan dengan `Ctrl+X`, lalu `Y`, lalu `Enter`.

### 5.3 Setup Prisma

```bash
# Generate Prisma Client
npx prisma generate

# Jalankan migrasi database
npx prisma migrate deploy

# (Opsional) Seed data dummy untuk testing
npm run seed:dummy
```

---

## 6. Menjalankan Aplikasi

### 6.1 Test Run Manual

```bash
# Jalankan dalam mode development
npm run dev

# Atau mode production
npm start
```

Aplikasi akan berjalan di `http://localhost:3000`

### 6.2 Test dari Windows Browser

Buka browser di Windows dan akses:
- `http://localhost:3000` - Homepage
- `http://localhost:3000/admin` - Admin Panel

**Login credentials:**
- Super Admin: `superadmin` / `password`
- Admin: `admin` / `password`

---

## 7. Setup PM2 (Process Manager)

PM2 memastikan aplikasi tetap berjalan dan restart otomatis jika crash.

### 7.1 Install PM2

```bash
npm install -g pm2
```

### 7.2 Buat Konfigurasi PM2

```bash
nano ~/apps/suaka/ecosystem.config.cjs
```

Isi dengan:

```javascript
module.exports = {
  apps: [
    {
      name: 'suaka',
      script: 'server.js',
      cwd: '/home/suaka/apps/suaka',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: '/home/suaka/apps/suaka/logs/error.log',
      out_file: '/home/suaka/apps/suaka/logs/output.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};
```

### 7.3 Buat Direktori Logs

```bash
mkdir -p ~/apps/suaka/logs
```

### 7.4 Jalankan dengan PM2

```bash
cd ~/apps/suaka

# Start aplikasi
pm2 start ecosystem.config.cjs

# Lihat status
pm2 status

# Lihat logs
pm2 logs suaka

# Monitor real-time
pm2 monit
```

### 7.5 PM2 Commands Berguna

```bash
# Restart aplikasi
pm2 restart suaka

# Stop aplikasi
pm2 stop suaka

# Delete dari PM2
pm2 delete suaka

# Simpan konfigurasi PM2 (untuk auto-start)
pm2 save

# Setup auto-start saat boot
pm2 startup
# Ikuti instruksi yang muncul
```

---

## 8. Setup Nginx (Reverse Proxy)

Nginx berfungsi sebagai reverse proxy dan dapat menangani SSL, caching, dll.

### 8.1 Install Nginx

```bash
sudo apt install -y nginx
```

### 8.2 Konfigurasi Nginx

```bash
# Buat file konfigurasi
sudo nano /etc/nginx/sites-available/suaka
```

Isi dengan:

```nginx
server {
    listen 80;
    server_name localhost suaka.local;

    # Logging
    access_log /var/log/nginx/suaka_access.log;
    error_log /var/log/nginx/suaka_error.log;

    # Max upload size (sesuaikan dengan MAX_FILE_SIZE di .env)
    client_max_body_size 50M;

    # Proxy ke aplikasi Node.js
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # Static files caching
    location /static/ {
        alias /home/suaka/apps/suaka/public/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Storage files
    location /storage/ {
        alias /home/suaka/apps/suaka/storage/;
        expires 7d;
        add_header Cache-Control "public";
    }
}
```

### 8.3 Aktifkan Konfigurasi

```bash
# Buat symbolic link
sudo ln -s /etc/nginx/sites-available/suaka /etc/nginx/sites-enabled/

# Hapus default config (opsional)
sudo rm /etc/nginx/sites-enabled/default

# Test konfigurasi
sudo nginx -t

# Restart Nginx
sudo service nginx restart
```

### 8.4 Akses via Nginx

Sekarang aplikasi dapat diakses melalui:
- `http://localhost` (port 80, melalui Nginx)
- `http://localhost:3000` (langsung ke Node.js)

---

## 9. Akses dari Windows

### 9.1 Menggunakan localhost

WSL2 secara otomatis mem-forward port ke Windows, jadi Anda bisa langsung akses:
- `http://localhost` atau `http://localhost:3000`

### 9.2 Setup Custom Domain (Opsional)

Edit file hosts di Windows:

1. Buka Notepad sebagai Administrator
2. Buka file `C:\Windows\System32\drivers\etc\hosts`
3. Tambahkan baris:

```
127.0.0.1    suaka.local
```

4. Simpan file
5. Akses `http://suaka.local` di browser

### 9.3 Mendapatkan IP WSL (untuk akses dari device lain)

```bash
# Di WSL, jalankan:
hostname -I
# Output contoh: 172.25.123.45

# Atau
ip addr show eth0 | grep inet
```

---

## 10. Manajemen Super Admin

Section ini menjelaskan cara mengatur akun Super Admin saat deployment pertama kali dan cara recovery jika lupa password.

### 10.1 Setup Super Admin Pertama Kali (Fresh Deployment)

Saat pertama kali deploy ke server baru, ada beberapa cara untuk membuat akun Super Admin:

#### Cara 1: Setup Wizard via Browser (Recommended untuk Production)

Ini adalah cara **paling mudah dan aman** untuk production deployment:

1. Deploy aplikasi dan jalankan
2. Akses `http://yourdomain.com/admin`
3. Sistem akan otomatis redirect ke `/admin/setup` jika belum ada user
4. Isi form:
   - Username
   - Full Name
   - Email
   - Password (min 8 karakter, kombinasi huruf, angka, simbol)
   - Confirm Password
5. Klik "Create Super Admin Account"
6. Setelah berhasil, Anda akan diarahkan ke halaman login

**Keuntungan Setup Wizard:**
- Tidak perlu akses terminal/SSH
- Password di-hash secara aman
- Validasi password strength
- Halaman setup otomatis disabled setelah Super Admin pertama dibuat

**Catatan Keamanan:**
- Setup wizard HANYA tersedia jika database belum memiliki user sama sekali
- Setelah Super Admin pertama dibuat, halaman `/admin/setup` tidak bisa diakses lagi
- Jika Anda mengakses `/admin/setup` setelah ada user, akan redirect ke dashboard

#### Cara 2: Menggunakan Seed Script (Development Only)

```bash
cd ~/apps/suaka

# Ini akan membuat akun default:
# - superadmin / admin123
# - admin / admin123
npm run seed
```

**PENTING**: Segera ganti password default setelah login!

#### Cara 3: Menggunakan Script Reset Admin (CLI Alternative)

```bash
cd ~/apps/suaka
npm run admin:reset
```

Script ini akan menampilkan menu interaktif:

```
========================================
   SUAKA - Admin Password Management
========================================

Existing admin users:

No.  Username         Role          Name
---  ---------------  ------------  --------------------
 1.  superadmin       SUPER_ADMIN   Super Administrator
 2.  admin            ADMIN         Administrator

Options:
  1. Reset password for existing user
  2. Create new Super Admin
  3. Exit

Select option (1-3):
```

Pilih opsi **2** untuk membuat Super Admin baru dengan password yang aman.

#### Cara 4: Manual via Prisma Studio

```bash
cd ~/apps/suaka

# Buka Prisma Studio (GUI database)
npx prisma studio
```

1. Buka browser ke `http://localhost:5555`
2. Klik tabel `User`
3. Klik `Add record`
4. Isi field:
   - username: `superadmin`
   - password: (hash dari bcrypt - lihat cara di bawah)
   - role: `SUPER_ADMIN`
   - name: `Super Administrator`
   - email: `admin@example.com`

Untuk generate password hash:

```bash
# Jalankan di Node.js REPL
node -e "const bcrypt = require('bcrypt'); bcrypt.hash('YourSecurePassword123', 10).then(console.log)"
```

#### Cara 5: Manual via SQL

```bash
# Masuk ke PostgreSQL
psql -h localhost -U suaka_user -d suaka_db
```

```sql
-- Generate password hash terlebih dahulu menggunakan bcrypt
-- Contoh hash untuk password "SecurePassword123":
INSERT INTO users (id, username, password, role, name, email, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'superadmin',
  '$2b$10$YourHashedPasswordHere',  -- Ganti dengan hash yang valid
  'SUPER_ADMIN',
  'Super Administrator',
  'admin@yourdomain.com',
  NOW(),
  NOW()
);
```

### 10.2 Lupa Password Super Admin

Jika Anda lupa password Super Admin, gunakan script reset:

```bash
cd ~/apps/suaka
npm run admin:reset
```

Pilih opsi **1** (Reset password for existing user), lalu pilih user yang ingin di-reset.

Script akan menawarkan:
- **Generate random password** - Lebih aman, password otomatis dibuat
- **Manual input** - Anda tentukan password sendiri

Contoh output:

```
========================================
   Password Reset Successful!
========================================
Username: superadmin
Password: xK9#mP2$vL5n
========================================

IMPORTANT: Save this password securely!
Change it immediately after first login.
```

### 10.3 Recovery Darurat via Database

Jika script tidak bisa dijalankan, reset password langsung via database:

```bash
# 1. Generate password hash baru
node -e "const bcrypt = require('bcrypt'); bcrypt.hash('NewPassword123!', 10).then(console.log)"
# Output: $2b$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# 2. Update di database
psql -h localhost -U suaka_user -d suaka_db

# Di dalam psql:
UPDATE users
SET password = '$2b$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
WHERE username = 'superadmin';
```

### 10.4 Best Practices Keamanan Akun Admin

1. **Jangan gunakan password default** di production
2. **Gunakan password yang kuat** (minimal 12 karakter, kombinasi huruf, angka, simbol)
3. **Ganti password secara berkala** (setiap 3-6 bulan)
4. **Batasi jumlah Super Admin** - Cukup 1-2 orang saja
5. **Catat password di tempat aman** (password manager seperti Bitwarden, 1Password)
6. **Aktifkan logging** untuk audit trail login admin

### 10.5 Daftar Role dan Permissions

| Role | Permissions |
|------|-------------|
| `SUPER_ADMIN` | Full access: User management, Settings, Backup/Restore, semua fitur admin |
| `ADMIN` | Thesis management, Master data, Statistics (tidak bisa manage users atau settings) |

---

## 11. Troubleshooting

### 11.1 PostgreSQL Tidak Bisa Start

```bash
# Cek status
sudo service postgresql status

# Jika tidak jalan, start manual
sudo service postgresql start

# Cek log error
sudo tail -f /var/log/postgresql/postgresql-*-main.log
```

### 11.2 Port 3000 Sudah Digunakan

```bash
# Cari proses yang menggunakan port
sudo lsof -i :3000

# Kill proses
sudo kill -9 <PID>

# Atau ganti port di .env
PORT=3001
```

### 11.3 Permission Error pada Storage

```bash
# Set permission yang benar
chmod -R 755 ~/apps/suaka/storage
chown -R $USER:$USER ~/apps/suaka/storage
```

### 11.4 Prisma Migration Error

```bash
# Reset database (HATI-HATI: menghapus semua data!)
npx prisma migrate reset

# Atau deploy ulang migrasi
npx prisma migrate deploy

# Generate ulang client
npx prisma generate
```

### 11.5 WSL Tidak Bisa Akses Internet

```bash
# Restart WSL dari PowerShell (Windows)
wsl --shutdown

# Buka ulang Ubuntu
```

### 11.6 Service Tidak Auto-Start di WSL

WSL tidak menjalankan systemd secara default. Buat script startup:

```bash
# Buat script startup
nano ~/startup.sh
```

Isi:

```bash
#!/bin/bash
sudo service postgresql start
sudo service nginx start
cd ~/apps/suaka && pm2 start ecosystem.config.cjs
```

```bash
# Beri permission execute
chmod +x ~/startup.sh

# Jalankan setiap kali buka WSL
./startup.sh
```

### 11.7 Mengaktifkan Systemd di WSL (Windows 11)

Edit `/etc/wsl.conf`:

```bash
sudo nano /etc/wsl.conf
```

Tambahkan:

```ini
[boot]
systemd=true
```

Restart WSL dari PowerShell:

```powershell
wsl --shutdown
```

---

## Quick Start Script

Buat script untuk memudahkan setup:

```bash
nano ~/setup-suaka.sh
```

```bash
#!/bin/bash

echo "=== Starting SUAKA Services ==="

# Start PostgreSQL
echo "Starting PostgreSQL..."
sudo service postgresql start

# Start Nginx
echo "Starting Nginx..."
sudo service nginx start

# Start aplikasi dengan PM2
echo "Starting SUAKA app..."
cd ~/apps/suaka
pm2 start ecosystem.config.cjs

echo ""
echo "=== SUAKA is running! ==="
echo "Access: http://localhost"
echo "Admin: http://localhost/admin"
echo ""
pm2 status
```

```bash
chmod +x ~/setup-suaka.sh
```

Jalankan dengan: `./setup-suaka.sh`

---

## Catatan Penting

1. **Ini adalah simulasi hosting** - untuk production sebenarnya, gunakan VPS/Cloud server dengan Ubuntu Server
2. **Backup database** secara berkala dengan `pg_dump`
3. **Update dependencies** secara berkala untuk keamanan
4. **Monitor logs** untuk mendeteksi masalah

---

## Referensi

- [WSL Documentation](https://docs.microsoft.com/en-us/windows/wsl/)
- [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)
- [PM2 Documentation](https://pm2.keymetrics.io/docs/)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
