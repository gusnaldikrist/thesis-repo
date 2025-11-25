# AWS Free Tier Deployment Guide

Panduan lengkap untuk deploy sistem Digital Thesis Repository ke AWS menggunakan free tier.

## Daftar Isi

1. [Prasyarat](#prasyarat)
2. [Arsitektur Deployment](#arsitektur-deployment)
3. [Setup EC2 (Free Tier)](#setup-ec2-free-tier)
4. [Setup RDS PostgreSQL (Free Tier)](#setup-rds-postgresql-free-tier)
5. [Konfigurasi Aplikasi](#konfigurasi-aplikasi)
6. [Setup Domain & SSL](#setup-domain--ssl)
7. [Monitoring & Maintenance](#monitoring--maintenance)
8. [Troubleshooting](#troubleshooting)

---

## Prasyarat

### Yang Anda Butuhkan

- Akun AWS (dengan kartu kredit untuk verifikasi, tidak akan dicharge jika tetap di free tier)
- Domain (opsional, bisa pakai free subdomain atau Route53)
- SSH client (PuTTY untuk Windows, atau terminal untuk Mac/Linux)
- Basic knowledge Linux command line

### AWS Free Tier Limits

**EC2 (Server):**
- 750 jam/bulan t3.micro (Free tier eligible)
- 30 GB EBS storage (gp2 atau gp3)
- 1 Elastic IP (jika digunakan)

**RDS (Database):**
- 750 jam/bulan db.t3.micro (Free tier eligible)
- 20 GB storage
- 20 GB backup storage

**Data Transfer:**
- 100 GB keluar/bulan (gabungan semua services)

---

## Arsitektur Deployment

```
Internet
    ↓
[Route53 / Domain] (optional)
    ↓
[EC2 Instance - t3.micro]
- Node.js app (port 3000)
- Nginx reverse proxy (port 80/443)
- PM2 process manager
    ↓
[RDS PostgreSQL - db.t3.micro]
- Database: thesis_repo_prod
    ↓
[S3 Bucket] (optional, untuk file storage)
```

---

## Setup EC2 (Free Tier)

### 1. Launch EC2 Instance

1. **Login ke AWS Console**
   - Buka https://console.aws.amazon.com
   - Pilih region terdekat (contoh: ap-southeast-1 untuk Singapore)

2. **Launch Instance**
   ```
   Services → EC2 → Launch Instance
   ```

3. **Konfigurasi Instance:**
   - **Name**: thesis-repo-server
   - **AMI**: Ubuntu Server 22.04 LTS (Free tier eligible)
   - **Instance Type**: t3.micro (Free tier eligible) ✓

   - **Key Pair**:
     - Click "Create new key pair"
     - **Key pair name**: `thesis-repo-key` (atau nama lain yang mudah diingat)
     - **Key pair type**: **RSA** ✓ (lebih kompatibel)
     - **Private key file format**:
       - Pilih **.ppk** jika pakai **PuTTY** (Windows) ✓
       - Pilih **.pem** jika pakai Terminal (Mac/Linux)
     - Download file dan **simpan dengan aman** (jangan upload ke GitHub!)
     - Simpan di: `C:\Users\YourName\.ssh\thesis-repo-key.ppk`

   - **Network Settings**:

     **A. Firewall (Security Group)**
     - ✓ **Create security group** (centang checkbox ini)
     - **Security group name**: `thesis-repo-sg`
     - **Description**: `Security group for thesis repository server`

     **B. Inbound Security Group Rules** - Centang 3 checkbox berikut:

     **RULE 1 - SSH (untuk Anda login sebagai admin):**
     ```
     ✓ Allow SSH traffic from

     Ada dropdown di sebelah kanan, pilih: "My IP" ✓

     Penjelasan pilihan dropdown:
     - Anywhere     = Semua orang bisa coba SSH (TIDAK AMAN ❌)
     - My IP        = Hanya IP Anda sekarang yang bisa SSH (AMAN ✓)
     - Custom       = Anda tentukan IP manual

     PILIH: "My IP" ✓
     ```
     AWS akan otomatis detect IP Anda saat ini (contoh: 114.10.20.30/32)

     **RULE 2 - HTTP (untuk website diakses publik):**
     ```
     ✓ Allow HTTP traffic from the internet

     (Tidak ada dropdown, langsung centang saja)
     ```
     Ini otomatis set "Anywhere" - semua orang bisa akses website via http://

     **RULE 3 - HTTPS (untuk website dengan SSL):**
     ```
     ✓ Allow HTTPS traffic from the internet

     (Tidak ada dropdown, langsung centang saja)
     ```
     Ini otomatis set "Anywhere" - semua orang bisa akses website via https://

     **Ringkasan - Yang Harus Anda Lakukan:**
     | Checkbox | Ada Dropdown? | Pilihan | Hasil |
     |----------|---------------|---------|-------|
     | ✓ Allow SSH traffic from | **Ya, ada** | Pilih **"My IP"** | Hanya Anda bisa SSH |
     | ✓ Allow HTTP traffic from the internet | Tidak | (otomatis Anywhere) | Publik bisa akses web |
     | ✓ Allow HTTPS traffic from the internet | Tidak | (otomatis Anywhere) | Publik bisa akses web (SSL) |

     **❓ Kenapa SSH pakai "My IP"?**
     - Lebih aman! Hanya komputer Anda yang bisa login sebagai admin
     - Mencegah orang lain coba hack via SSH
     - User tetap bisa akses website via HTTP/HTTPS

     **⚠️ Bagaimana jika IP saya berubah nanti?**
     Jika suatu saat Anda tidak bisa SSH lagi (karena IP rumah berubah):
     1. Buka AWS Console → EC2 → Security Groups
     2. Pilih security group "thesis-repo-sg"
     3. Edit Inbound Rules → Edit rule SSH
     4. Klik dropdown, pilih "My IP" lagi (akan auto-detect IP baru Anda)
     5. Save rules

   - **Storage**:
     - **Size**: 30 GB
     - **Volume type**: gp3 (Free tier eligible)
     - **Delete on termination**: ✓ (centang)

4. **Launch Instance**

### 2. Elastic IP (Optional tapi Disarankan)

```
EC2 → Elastic IPs → Allocate Elastic IP address
→ Associate dengan instance Anda
```

**Catatan**: Elastic IP gratis jika attached ke running instance, tapi kena charge jika tidak digunakan.

### 3. Connect ke EC2

#### **Windows (PuTTY):**

1. **Buka PuTTY**

2. **Session Settings:**
   ```
   Host Name (or IP address): ubuntu@<elastic-ip-anda>
   Port: 22
   Connection type: SSH
   ```
   Contoh: `ubuntu@13.229.123.456`

3. **Load Private Key:**
   ```
   Left panel: Connection → SSH → Auth → Credentials
   Private key file for authentication: [Browse]
   → Pilih file thesis-repo-key.ppk yang sudah Anda download
   ```

4. **Save Session (opsional):**
   ```
   Kembali ke Session (panel atas)
   Saved Sessions: thesis-server
   Click "Save"
   ```
   Next time tinggal double-click "thesis-server"

5. **Click "Open"**

6. **Security Alert pertama kali:**
   ```
   "The server's host key is not cached..."
   → Click "Accept"
   ```

7. **Done!** Anda masuk ke terminal Ubuntu

#### **Mac/Linux (Terminal):**

```bash
# Set permission key
chmod 400 thesis-repo-key.pem

# Connect
ssh -i thesis-repo-key.pem ubuntu@<elastic-ip>

# Contoh:
# ssh -i ~/.ssh/thesis-repo-key.pem ubuntu@13.229.123.456
```

#### **Jika Download .pem tapi Pakai PuTTY:**

1. Buka **PuTTYgen** (sudah include saat install PuTTY)
2. **Conversions → Import key** → Pilih file `.pem`
3. **Save private key** → Simpan sebagai `.ppk`
4. Gunakan file `.ppk` di PuTTY

### 4. Install Dependencies di EC2

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify
node --version  # Should be v20.x
npm --version

# Install PM2 (Process Manager)
sudo npm install -g pm2

# Install Nginx
sudo apt install -y nginx

# Install Git
sudo apt install -y git
```

---

## Setup RDS PostgreSQL (Free Tier)

### 1. Create RDS Instance

1. **Buka RDS Console**
   ```
   Services → RDS → Create Database
   ```

2. **Database Creation Method**
   - Pilih: **Full configuration** ✓
   - JANGAN pilih "Easy create" (tidak bisa kontrol Free Tier)

3. **Engine Options**
   - Engine type: **PostgreSQL**
   - Version: PostgreSQL 15.x (latest stable)

4. **Templates**
   - Pilih: **Free tier** ✓

5. **Settings**
   ```
   DB instance identifier: thesis-repo-db
   Master username: postgres
   Master password: [buat password kuat, simpan dengan aman]
   ```

6. **Instance Configuration**
   - DB instance class: **db.t3.micro** (Free tier eligible) ✓

7. **Storage**
   - Storage type: General Purpose SSD (gp2)
   - Allocated storage: **20 GB** (free tier limit)
   - ✓ Enable storage autoscaling (optional)
   - Maximum: 25 GB

8. **Connectivity**
   - VPC: Default VPC
   - Public access: **Yes** (untuk akses dari EC2)
   - VPC security group: Create new
     - Name: thesis-db-sg
   - Availability Zone: No preference

9. **Database Authentication**
   - Pilih: **Password authentication**

10. **Additional Configuration**
    ```
    Initial database name: thesis_repo_prod
    Backup retention: 7 days (free)
    ```

11. **Create Database** (tunggu 5-10 menit)

### 2. Konfigurasi Security Group RDS

1. **Buka RDS instance → Connectivity & Security**
2. **Klik security group (thesis-db-sg)**
3. **Edit Inbound Rules**
   ```
   Type: PostgreSQL
   Protocol: TCP
   Port: 5432
   Source: [security-group-id-ec2-instance]
   Description: Allow from EC2
   ```

### 3. Test Koneksi dari EC2

```bash
# Install PostgreSQL client di EC2
sudo apt install -y postgresql-client

# Test koneksi
psql -h <rds-endpoint> -U postgres -d thesis_repo_prod

# Example:
# psql -h thesis-repo-db.xxxxxx.ap-southeast-1.rds.amazonaws.com -U postgres -d thesis_repo_prod

# Masukkan password
# Jika berhasil, Anda akan masuk ke PostgreSQL prompt
```

---

## Konfigurasi Aplikasi

### 1. Clone Repository ke EC2

```bash
# Buat directory untuk aplikasi
sudo mkdir -p /var/www
sudo chown -R ubuntu:ubuntu /var/www

# Clone repository
cd /var/www
git clone https://github.com/your-username/thesis-repo.git
cd thesis-repo
```

### 2. Setup Environment Variables

```bash
# Buat file .env
nano .env
```

**Isi .env:**
```bash
# Database
DATABASE_URL="postgresql://postgres:YOUR_RDS_PASSWORD@your-rds-endpoint:5432/thesis_repo_prod?schema=public"

# Example:
# DATABASE_URL="postgresql://postgres:MySecurePass123@thesis-repo-db.xxxxxx.ap-southeast-1.rds.amazonaws.com:5432/thesis_repo_prod?schema=public"

# Server
NODE_ENV=production
PORT=3000

# Session Secret (generate dengan: openssl rand -base64 32)
SESSION_SECRET=your-super-secret-session-key-here-min-32-chars

# File Upload
UPLOAD_DIR=/var/www/thesis-repo/uploads
MAX_FILE_SIZE=52428800

# Optional: S3 untuk file storage
# AWS_REGION=ap-southeast-1
# AWS_S3_BUCKET=thesis-repo-files
# AWS_ACCESS_KEY_ID=your-access-key
# AWS_SECRET_ACCESS_KEY=your-secret-key

# Application
APP_NAME="Digital Thesis Repository"
APP_URL=http://your-domain.com
```

**Set permission:**
```bash
chmod 600 .env
```

### 3. Install Dependencies & Build

```bash
# Install dependencies
npm ci --production

# Install Prisma CLI
npm install prisma --save-dev

# Generate Prisma Client
npx prisma generate

# Run migrations
npx prisma migrate deploy

# Seed initial data (admin users)
npm run seed
```

### 4. Setup PM2

```bash
# Start aplikasi dengan PM2
pm2 start npm --name "thesis-repo" -- start

# Atau jika pakai custom script:
pm2 start src/server.js --name "thesis-repo" -i max

# Setup PM2 startup
pm2 startup
# Copy dan jalankan command yang muncul

# Save PM2 process list
pm2 save

# Monitor
pm2 monit

# Logs
pm2 logs thesis-repo
```

### 5. Konfigurasi Nginx

```bash
# Buat konfigurasi Nginx
sudo nano /etc/nginx/sites-available/thesis-repo
```

**Isi konfigurasi:**
```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;
    # Atau gunakan IP: server_name 13.229.xxx.xxx;

    client_max_body_size 100M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts untuk upload file besar
        proxy_connect_timeout 600;
        proxy_send_timeout 600;
        proxy_read_timeout 600;
        send_timeout 600;
    }

    # Static files (jika ada)
    location /uploads {
        alias /var/www/thesis-repo/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

**Enable site:**
```bash
# Enable konfigurasi
sudo ln -s /etc/nginx/sites-available/thesis-repo /etc/nginx/sites-enabled/

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test konfigurasi
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx

# Enable Nginx startup
sudo systemctl enable nginx
```

### 6. Test Aplikasi

```bash
# Cek apakah aplikasi berjalan
pm2 status

# Cek logs
pm2 logs thesis-repo

# Test dari browser
# Buka: http://<elastic-ip> atau http://your-domain.com
```

---

## Setup Domain & SSL

### Option 1: Menggunakan Domain Sendiri

1. **Point Domain ke Elastic IP**
   ```
   Di domain registrar Anda (Namecheap, GoDaddy, dll):

   A Record:
   Name: @
   Value: <elastic-ip>

   A Record:
   Name: www
   Value: <elastic-ip>
   ```

2. **Install Certbot (Let's Encrypt SSL)**
   ```bash
   # Install Certbot
   sudo apt install -y certbot python3-certbot-nginx

   # Obtain SSL certificate
   sudo certbot --nginx -d your-domain.com -d www.your-domain.com

   # Follow prompts:
   # - Enter email
   # - Agree to terms
   # - Choose redirect HTTP to HTTPS (option 2)

   # Auto-renewal test
   sudo certbot renew --dry-run
   ```

3. **Verify HTTPS**
   ```
   Buka: https://your-domain.com
   ```

### Option 2: Menggunakan Route53 (AWS)

1. **Register Domain di Route53** (sekitar $12/tahun untuk .com)
   ```
   Services → Route53 → Registered domains → Register domain
   ```

2. **Create Hosted Zone** (otomatis jika register via Route53)

3. **Create Record**
   ```
   Record name: (kosong untuk root domain)
   Record type: A
   Value: <elastic-ip>

   Record name: www
   Record type: A
   Value: <elastic-ip>
   ```

4. **Setup SSL dengan Certbot** (sama seperti Option 1)

---

## Monitoring & Maintenance

### 1. Setup Basic Monitoring

**PM2 Monitoring:**
```bash
# Real-time monitoring
pm2 monit

# Status
pm2 status

# Logs
pm2 logs

# Restart jika needed
pm2 restart thesis-repo

# Reload (zero-downtime)
pm2 reload thesis-repo
```

**System Resources:**
```bash
# CPU & Memory
htop
# Install: sudo apt install htop

# Disk usage
df -h

# Check logs size
du -sh /var/log/*
```

**Nginx Logs:**
```bash
# Access logs
sudo tail -f /var/log/nginx/access.log

# Error logs
sudo tail -f /var/log/nginx/error.log
```

### 2. Database Backup

**Manual Backup dari EC2:**
```bash
# Backup database
pg_dump -h <rds-endpoint> -U postgres -d thesis_repo_prod > backup_$(date +%Y%m%d).sql

# Restore jika needed
psql -h <rds-endpoint> -U postgres -d thesis_repo_prod < backup_20250125.sql
```

**Automated Backup:**
RDS sudah otomatis backup setiap hari (retention 7 hari di free tier).

**Backup Files/Uploads:**
```bash
# Backup uploads directory
tar -czf uploads_backup_$(date +%Y%m%d).tar.gz /var/www/thesis-repo/uploads

# Upload ke S3 (optional)
aws s3 cp uploads_backup_20250125.tar.gz s3://your-backup-bucket/
```

### 3. Update Aplikasi

```bash
# Pull latest code
cd /var/www/thesis-repo
git pull origin main

# Install new dependencies
npm ci --production

# Run migrations
npx prisma migrate deploy

# Rebuild if needed
npm run build  # jika ada build step

# Reload app (zero-downtime)
pm2 reload thesis-repo

# Check status
pm2 status
pm2 logs thesis-repo
```

### 4. Rotating Logs

```bash
# Setup logrotate untuk PM2
sudo pm2 install pm2-logrotate

# Configure (optional)
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

---

## Setup Firewall (Optional tapi Disarankan)

```bash
# Install UFW
sudo apt install -y ufw

# Default policies
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Allow SSH (PENTING! Jangan lupa ini)
sudo ufw allow 22/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable

# Check status
sudo ufw status verbose
```

---

## Troubleshooting

### Aplikasi Tidak Bisa Diakses

1. **Cek PM2 Status:**
   ```bash
   pm2 status
   pm2 logs thesis-repo
   ```

2. **Cek Nginx:**
   ```bash
   sudo systemctl status nginx
   sudo nginx -t
   sudo tail -f /var/log/nginx/error.log
   ```

3. **Cek Security Group EC2:**
   - Port 80 dan 443 terbuka?
   - Source: 0.0.0.0/0 (anywhere)

4. **Cek Firewall:**
   ```bash
   sudo ufw status
   ```

### Database Connection Error

1. **Test koneksi:**
   ```bash
   psql -h <rds-endpoint> -U postgres -d thesis_repo_prod
   ```

2. **Cek Security Group RDS:**
   - Port 5432 terbuka untuk EC2 security group?

3. **Cek .env DATABASE_URL:**
   - Password benar?
   - Endpoint benar?
   - Database name benar?

### High Memory Usage (Free Tier Limit)

**t3.micro hanya punya 1GB RAM!**

**Optimize Node.js:**
```bash
# Restart dengan memory limit
pm2 delete thesis-repo
pm2 start src/server.js --name thesis-repo --max-memory-restart 800M

# Atau edit ecosystem.config.js:
module.exports = {
  apps: [{
    name: 'thesis-repo',
    script: './src/server.js',
    instances: 1,
    max_memory_restart: '800M',
    env: {
      NODE_ENV: 'production'
    }
  }]
};

pm2 start ecosystem.config.js
```

**Add Swap (temporary solution):**
```bash
# Create 2GB swap
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Make permanent
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### SSL Certificate Issues

```bash
# Renew manually
sudo certbot renew

# Force renew
sudo certbot renew --force-renewal

# Check certificate expiry
sudo certbot certificates
```

### Disk Space Full

```bash
# Check usage
df -h

# Find large files
sudo du -h --max-depth=1 / | sort -hr | head -20

# Clean old logs
sudo journalctl --vacuum-time=3d

# Clean PM2 logs
pm2 flush

# Clean package caches
sudo apt clean
npm cache clean --force
```

### Login Tidak Berhasil (Redirect ke /login)

**Gejala:** Login form redirect kembali ke /login tanpa error message atau dengan "Invalid username or password"

**Penyebab umum:**

1. **Session cookie tidak tersimpan (HTTP deployment)**
   ```bash
   # Cek apakah USE_HTTPS=true di .env
   # Untuk HTTP deployment, pastikan USE_HTTPS tidak di-set atau false
   grep USE_HTTPS /var/www/thesis-repo/.env

   # Seharusnya tidak ada atau:
   # USE_HTTPS=false
   ```

2. **Password hash tidak cocok**
   ```bash
   cd /var/www/thesis-repo

   # Test password verification
   node --input-type=module -e "
   import bcrypt from 'bcrypt';
   import { PrismaClient } from '@prisma/client';
   const prisma = new PrismaClient();
   const user = await prisma.user.findUnique({where: {username: 'superadmin'}});
   console.log('Hash:', user.password);
   const result = await bcrypt.compare('password', user.password);
   console.log('Password match:', result);
   await prisma.\$disconnect();
   "
   ```

   Jika hasil `false`, reset password:
   ```bash
   node --input-type=module -e "
   import { PrismaClient } from '@prisma/client';
   import bcrypt from 'bcrypt';
   const prisma = new PrismaClient();
   const hash = await bcrypt.hash('password', 10);
   await prisma.user.update({
     where: { username: 'superadmin' },
     data: { password: hash }
   });
   console.log('✅ Password reset successful');
   await prisma.\$disconnect();
   "

   # Restart aplikasi untuk clear lockout
   pm2 restart thesis-repo
   ```

3. **Account locked (terlalu banyak failed attempts)**
   ```bash
   # Restart aplikasi untuk clear in-memory lockout
   pm2 restart thesis-repo

   # Atau tunggu 15 menit (default lockout duration)
   ```

4. **Redis connection issue**
   ```bash
   # Test Redis
   redis-cli ping
   # Should return: PONG

   # Cek Redis URL di .env
   grep REDIS_URL /var/www/thesis-repo/.env
   # Should be: REDIS_URL=redis://localhost:6379
   ```

### Bcrypt Error: "invalid ELF header"

**Gejala:** Error `bcrypt_lib.node: invalid ELF header` di logs

**Penyebab:** bcrypt binary dikompilasi untuk Windows, tidak compatible dengan Linux

**Solusi:**
```bash
cd /var/www/thesis-repo

# Stop aplikasi
pm2 stop thesis-repo

# Install build tools jika belum ada
sudo apt-get install -y build-essential python3

# Hapus node_modules dan reinstall
rm -rf node_modules package-lock.json
npm install

# Generate Prisma client
npx prisma generate

# Verify bcrypt binary
file node_modules/bcrypt/lib/binding/napi-v3/bcrypt_lib.node
# Should show: "ELF 64-bit LSB shared object" (bukan "PE32+ executable")

# Restart aplikasi
pm2 restart thesis-repo
```

**Pencegahan:**
- Pastikan `node_modules/` ada di `.gitignore`
- Jangan commit node_modules ke git
- Selalu run `npm install` di server deployment, bukan copy dari development machine

---

## Cost Estimation

### Free Tier (12 bulan pertama)

**Biaya: $0/bulan** jika tetap dalam limits:
- EC2 t3.micro: 750 jam/bulan (cukup untuk 1 instance 24/7)
- RDS db.t3.micro: 750 jam/bulan (cukup untuk 1 instance 24/7)
- 30 GB EBS storage
- 20 GB RDS storage
- 100 GB data transfer keluar

### Setelah Free Tier (estimasi)

**Region: ap-southeast-1 (Singapore)**

- EC2 t3.micro: ~$7.50/bulan
- RDS db.t3.micro: ~$14/bulan
- EBS 30 GB: ~$3/bulan
- RDS storage 20 GB: ~$2/bulan
- Data transfer: ~$9/100GB
- **Total: ~$35-40/bulan**

**Cara Hemat:**
- Pakai t4g.micro (ARM, lebih murah ~20%)
- Stop instance saat tidak digunakan (development)
- Gunakan Reserved Instances (diskon 30-70% untuk production)
- Optimize images dan file size untuk kurangi data transfer

---

## Checklist Deployment

- [ ] EC2 instance running (t3.micro) ✓
- [ ] Elastic IP attached
- [ ] Security Group configured (22, 80, 443)
- [ ] RDS PostgreSQL running (db.t3.micro) ✓
- [ ] RDS Security Group configured (5432)
- [ ] Node.js installed
- [ ] PM2 installed dan running
- [ ] Nginx configured dan running
- [ ] .env file configured
- [ ] Database migrated
- [ ] Initial data seeded
- [ ] Domain pointed (jika ada)
- [ ] SSL certificate installed
- [ ] Backup strategy setup
- [ ] Monitoring configured

---

## Useful Commands Cheatsheet

```bash
# PM2
pm2 status
pm2 logs thesis-repo
pm2 restart thesis-repo
pm2 reload thesis-repo
pm2 monit

# Nginx
sudo systemctl status nginx
sudo systemctl restart nginx
sudo nginx -t

# Database
psql -h <rds-endpoint> -U postgres -d thesis_repo_prod
npx prisma studio  # Database GUI

# System
htop
df -h
free -m
sudo tail -f /var/log/nginx/error.log

# Updates
cd /var/www/thesis-repo
git pull
npm ci --production
npx prisma migrate deploy
pm2 reload thesis-repo
```

---

## Resources

- [AWS Free Tier](https://aws.amazon.com/free/)
- [EC2 Documentation](https://docs.aws.amazon.com/ec2/)
- [RDS Documentation](https://docs.aws.amazon.com/rds/)
- [PM2 Documentation](https://pm2.keymetrics.io/)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [Let's Encrypt](https://letsencrypt.org/)
- [Prisma Production Best Practices](https://www.prisma.io/docs/guides/performance-and-optimization/connection-management)

---

## Support

Jika mengalami masalah:

1. Cek logs: `pm2 logs thesis-repo`
2. Cek Nginx: `sudo tail -f /var/log/nginx/error.log`
3. Cek database connection
4. Review checklist di atas
5. Buat issue di repository GitHub

---

**Good luck dengan deployment! 🚀**
