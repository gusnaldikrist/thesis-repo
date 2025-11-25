# Panduan Deploy Thesis Repository ke GCP Free Tier

Panduan lengkap untuk deploy aplikasi thesis repository ke Google Cloud Platform menggunakan Free Tier (e2-micro instance).

## Free Tier Specifications

| Spesifikasi | Detail |
|-------------|--------|
| **Instance Type** | e2-micro |
| **vCPU** | 0.25 (shared) |
| **RAM** | 1 GB |
| **Region** | us-west1, us-central1, us-east1 |
| **Storage** | 30 GB HDD (standard persistent disk) |
| **Bandwidth** | 1 GB egress/bulan ke region lain |

---

## Part 1: Setup GCP Compute Engine

### 1.1 Buat Project di Google Cloud

1. Buka [Google Cloud Console](https://console.cloud.google.com/)
2. Klik **Select Project** → **New Project**
3. Nama project: `thesis-repository` (atau sesuai keinginan)
4. Klik **Create**

### 1.2 Aktifkan Billing (Wajib untuk Free Tier)

> ⚠️ Meski free tier, GCP tetap minta billing account. Tidak akan dicharge selama dalam limit.

1. **Navigation Menu** → **Billing**
2. Link project ke billing account
3. Pastikan budget alert aktif untuk keamanan

### 1.3 Buat VM Instance

1. **Navigation Menu** → **Compute Engine** → **VM Instances**
2. Klik **Create Instance**

**Konfigurasi:**

| Setting | Value |
|---------|-------|
| **Name** | `thesis-server` |
| **Region** | `us-central1` (Iowa) - **WAJIB untuk free tier** |
| **Zone** | `us-central1-a` |
| **Machine type** | `e2-micro` (2 vCPU, 1 GB memory) |

**Boot Disk:**
- Klik **Change**
- **Operating System**: Ubuntu
- **Version**: Ubuntu 22.04 LTS
- **Boot disk type**: Standard persistent disk
- **Size**: 30 GB
- Klik **Select**

**Firewall:**
- ✅ Allow HTTP traffic
- ✅ Allow HTTPS traffic

3. Klik **Create**

### 1.4 Setup Static IP (Opsional tapi Recommended)

1. **VPC Network** → **IP Addresses** → **External IP addresses**
2. Cari IP VM thesis-server
3. Klik **Reserve** untuk menjadikan static

### 1.5 Konfigurasi Firewall untuk Custom Port

```bash
# Di Cloud Shell atau gcloud CLI
gcloud compute firewall-rules create allow-node \
    --allow tcp:3000 \
    --source-ranges 0.0.0.0/0 \
    --description "Allow Node.js port"
```

---

## Part 2: Konfigurasi Server

### 2.1 Connect ke VM

```bash
# Via Cloud Console: Klik "SSH" button di VM list
# Atau via gcloud CLI:
gcloud compute ssh thesis-server --zone=us-central1-a
```

### 2.2 Update System & Install Dependencies

```bash
# Update packages
sudo apt update && sudo apt upgrade -y

# Install essential tools
sudo apt install -y curl wget git build-essential
```

### 2.3 Setup Swap File (PENTING untuk 1GB RAM)

```bash
# Buat swap 2GB
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Permanent swap
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Optimize swap settings
echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
sudo sysctl -p

# Verify
free -h
```

### 2.4 Install Node.js 20 LTS

```bash
# Install Node.js via NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify
node --version  # Should show v20.x.x
npm --version
```

### 2.5 Install PostgreSQL

```bash
# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Start & enable
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify
sudo systemctl status postgresql
```

### 2.6 Konfigurasi PostgreSQL

```bash
# Login sebagai postgres user
sudo -u postgres psql

# Dalam PostgreSQL shell:
```

```sql
-- Buat database
CREATE DATABASE thesis_repo_prod;

-- Buat user dengan password
CREATE USER thesis_user WITH ENCRYPTED PASSWORD 'your_secure_password_here';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE thesis_repo_prod TO thesis_user;

-- Connect ke database untuk grant schema
\c thesis_repo_prod

-- Grant schema privileges (penting untuk Prisma)
GRANT ALL ON SCHEMA public TO thesis_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO thesis_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO thesis_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO thesis_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO thesis_user;

-- Exit
\q
```

### 2.7 Tuning PostgreSQL untuk Low Memory

```bash
# Edit PostgreSQL config
sudo nano /etc/postgresql/14/main/postgresql.conf
```

**Ubah nilai berikut:**
```conf
# Memory Settings (optimized for 1GB RAM)
shared_buffers = 128MB
effective_cache_size = 256MB
work_mem = 4MB
maintenance_work_mem = 64MB

# Connections
max_connections = 20

# Write Performance
checkpoint_completion_target = 0.9
wal_buffers = 4MB
```

```bash
# Restart PostgreSQL
sudo systemctl restart postgresql
```

### 2.8 Install Nginx

```bash
# Install Nginx
sudo apt install -y nginx

# Start & enable
sudo systemctl start nginx
sudo systemctl enable nginx

# Verify - visit http://YOUR_VM_IP
```

### 2.9 Install PM2 (Process Manager)

```bash
# Install PM2 globally
sudo npm install -g pm2
```

---

## Part 3: Deploy Aplikasi

### 3.1 Clone Repository

```bash
# Buat directory
sudo mkdir -p /var/www
sudo chown $USER:$USER /var/www
cd /var/www

# Clone repo (ganti dengan repo URL kamu)
git clone https://github.com/YOUR_USERNAME/thesis-repo.git
cd thesis-repo
```

### 3.2 Setup Environment Variables

```bash
# Copy example env atau buat baru
nano .env
```

**Isi `.env`:**
```env
# Server
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL="postgresql://thesis_user:your_secure_password_here@localhost:5432/thesis_repo_prod?schema=public"

# Session
SESSION_SECRET="generate_random_string_here_minimum_32_chars"

# File Upload
UPLOAD_DIR=/var/www/thesis-repo/uploads
MAX_FILE_SIZE=52428800

# App URL (ganti dengan domain/IP kamu)
APP_URL=http://YOUR_VM_IP
```

**Generate random string untuk SESSION_SECRET:**
```bash
openssl rand -hex 32
```

### 3.3 Install Dependencies & Build

```bash
# Install dependencies
npm ci --production=false

# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate deploy

# Create uploads directory
mkdir -p uploads
chmod 755 uploads
```

### 3.4 Seed Initial Data (Opsional)

```bash
# Buat admin user
npx prisma db seed
# Atau jika tidak ada seed, buat manual via Prisma Studio
```

### 3.5 Test Run Manual

```bash
# Test run
node src/app.js

# Kalau sukses, Ctrl+C untuk stop
```

### 3.6 Setup PM2

```bash
# Buat PM2 ecosystem file
nano ecosystem.config.js
```

**Isi `ecosystem.config.js`:**
```javascript
module.exports = {
  apps: [{
    name: 'thesis-repo',
    script: 'src/app.js',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: '/var/www/thesis-repo/logs/err.log',
    out_file: '/var/www/thesis-repo/logs/out.log',
    log_file: '/var/www/thesis-repo/logs/combined.log',
    time: true
  }]
};
```

```bash
# Buat logs directory
mkdir -p logs

# Start dengan PM2
pm2 start ecosystem.config.js

# Save PM2 config
pm2 save

# Setup PM2 startup (auto-start setelah reboot)
pm2 startup
# Jalankan command yang diberikan PM2

# Verify
pm2 status
pm2 logs thesis-repo
```

### 3.7 Konfigurasi Nginx Reverse Proxy

```bash
# Buat Nginx config
sudo nano /etc/nginx/sites-available/thesis-repo
```

**Isi konfigurasi:**
```nginx
server {
    listen 80;
    server_name YOUR_VM_IP;  # Ganti dengan IP atau domain

    # Logging
    access_log /var/log/nginx/thesis-repo.access.log;
    error_log /var/log/nginx/thesis-repo.error.log;

    # Max upload size
    client_max_body_size 50M;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;

    # Static files
    location /uploads {
        alias /var/www/thesis-repo/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location /public {
        alias /var/www/thesis-repo/public;
        expires 7d;
        add_header Cache-Control "public";
    }

    # Proxy to Node.js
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
        proxy_read_timeout 90;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/thesis-repo /etc/nginx/sites-enabled/

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test config
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### 3.8 Verify Deployment

```bash
# Check PM2 status
pm2 status

# Check Nginx status
sudo systemctl status nginx

# Test locally
curl http://localhost:3000

# Test via Nginx
curl http://localhost
```

Buka browser: `http://YOUR_VM_IP`

---

## Part 4: SSL/HTTPS dengan Let's Encrypt

> ⚠️ **Prerequisite**: Kamu perlu domain yang sudah pointing ke IP VM

### 4.1 Setup Domain (Jika Ada)

Di DNS provider (Cloudflare, Namecheap, dll):
```
Type: A
Name: @ (atau subdomain)
Value: YOUR_VM_IP
TTL: Auto
```

### 4.2 Install Certbot

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx
```

### 4.3 Generate SSL Certificate

```bash
# Generate certificate (ganti domain)
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Ikuti prompt:
# - Enter email
# - Agree to ToS
# - Choose redirect HTTP to HTTPS (recommended)
```

### 4.4 Verify Auto-Renewal

```bash
# Test renewal
sudo certbot renew --dry-run

# Certbot sudah auto-setup cron job
sudo systemctl status certbot.timer
```

### 4.5 Update Environment

```bash
# Update .env
nano /var/www/thesis-repo/.env
```

```env
APP_URL=https://yourdomain.com
```

```bash
# Restart app
pm2 restart thesis-repo
```

---

## Part 5: Maintenance Commands

### Daily Operations

```bash
# Check app status
pm2 status
pm2 logs thesis-repo --lines 100

# Check system resources
htop
free -h
df -h

# Check Nginx logs
sudo tail -f /var/log/nginx/thesis-repo.access.log
sudo tail -f /var/log/nginx/thesis-repo.error.log
```

### Update Application

```bash
cd /var/www/thesis-repo

# Pull latest code
git pull origin main

# Install new dependencies (if any)
npm ci --production=false

# Run migrations (if any)
npx prisma migrate deploy

# Restart app
pm2 restart thesis-repo
```

### Database Backup

```bash
# Backup database
pg_dump -U thesis_user -h localhost thesis_repo_prod > backup_$(date +%Y%m%d).sql

# Restore (if needed)
psql -U thesis_user -h localhost thesis_repo_prod < backup_file.sql
```

### Auto-Backup dengan Cron

```bash
# Edit crontab
crontab -e

# Add daily backup at 2 AM
0 2 * * * pg_dump -U thesis_user thesis_repo_prod > /var/www/backups/db_$(date +\%Y\%m\%d).sql
```

---

## Quick Reference Card

### Useful Commands Cheatsheet

| Task | Command |
|------|---------|
| SSH ke VM | `gcloud compute ssh thesis-server --zone=us-central1-a` |
| App status | `pm2 status` |
| App logs | `pm2 logs thesis-repo` |
| Restart app | `pm2 restart thesis-repo` |
| Nginx reload | `sudo systemctl reload nginx` |
| DB connect | `psql -U thesis_user -d thesis_repo_prod` |
| Check disk | `df -h` |
| Check memory | `free -h` |
| Check CPU | `htop` |

### File Locations

```
/var/www/thesis-repo/        # Application
/var/www/thesis-repo/.env    # Environment config
/var/www/thesis-repo/uploads # Uploaded files
/var/www/thesis-repo/logs    # PM2 logs
/etc/nginx/sites-available/  # Nginx config
/var/log/nginx/              # Nginx logs
```

### Estimated Monthly Cost: **$0**

Selama:
- ✅ Region: us-central1, us-west1, atau us-east1
- ✅ Instance: e2-micro
- ✅ Disk: ≤30GB standard
- ✅ Egress: ≤1GB ke region lain

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Out of memory | Cek swap aktif: `free -h`, restart PM2 |
| App not starting | `pm2 logs thesis-repo`, cek .env |
| 502 Bad Gateway | PM2 tidak jalan, `pm2 restart thesis-repo` |
| DB connection error | Cek PostgreSQL: `sudo systemctl status postgresql` |
| Permission denied | `sudo chown -R $USER:$USER /var/www/thesis-repo` |
