# Panduan Deployment & Hosting

**Sistem Thesis Repository - Deployment Guide**

Dokumentasi lengkap cara deploy dan hosting sistem thesis repository dengan berbagai skema hosting yang tersedia.

---

## Daftar Isi

1. [System Requirements](#system-requirements)
2. [Persiapan Deployment](#persiapan-deployment)
3. [Opsi Hosting](#opsi-hosting)
   - [VPS (Recommended)](#1-vps-virtual-private-server-recommended)
   - [PaaS (Easiest)](#2-paas-platform-as-a-service-easiest)
   - [Docker Deployment](#3-docker-deployment)
   - [Cloud Platforms](#4-cloud-platforms-aws-gcp-azure)
   - [Shared Hosting](#5-shared-hosting-cpanel)
   - [On-Premise Server](#6-on-premise-server)
   - [Vercel (Serverless)](#7-vercel-serverless---not-recommended)
4. [Post-Deployment](#post-deployment)
5. [Monitoring & Maintenance](#monitoring--maintenance)
6. [Troubleshooting](#troubleshooting)

---

## System Requirements

### Minimum Requirements

| Resource | Specification |
|----------|---------------|
| **CPU** | 2 cores |
| **RAM** | 2 GB |
| **Storage** | 20 GB SSD |
| **Bandwidth** | 1 TB/month |
| **OS** | Ubuntu 20.04/22.04 LTS |

### Recommended Requirements (Production)

| Resource | Specification |
|----------|---------------|
| **CPU** | 4 cores |
| **RAM** | 4-8 GB |
| **Storage** | 50+ GB SSD |
| **Bandwidth** | Unlimited |
| **OS** | Ubuntu 22.04 LTS |

### Software Requirements

- Node.js 18 LTS atau lebih baru
- PostgreSQL 15+
- Redis 7+ (optional, untuk caching)
- Nginx (reverse proxy & SSL)
- PM2 (process manager)
- Git

---

## Persiapan Deployment

### 1. Persiapan Kode

**Clone repository:**
```bash
git clone https://github.com/your-username/thesis-repo.git
cd thesis-repo
```

**Install dependencies:**
```bash
npm install --production
```

**Setup environment variables:**
```bash
cp .env.example .env
nano .env
```

**Environment Variables Penting:**
```env
# Application
NODE_ENV=production
PORT=3000
APP_URL=https://your-domain.com

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/thesis_db"

# Session
SESSION_SECRET=your-very-long-random-secret-key-here

# Email (untuk password reset, notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@your-domain.com

# Redis (optional)
REDIS_URL=redis://localhost:6379

# Upload
UPLOAD_DIR=/var/www/thesis-repo/uploads
MAX_FILE_SIZE=52428800

# Security
CSRF_SECRET=another-random-secret-key
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=100
```

**Generate secrets:**
```bash
# Generate random secrets
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Database Setup

**Jalankan migrations:**
```bash
npx prisma migrate deploy
```

**Seed initial data (optional):**
```bash
npx prisma db seed
```

### 3. Build Assets

Jika ada assets yang perlu di-build:
```bash
npm run build
```

---

## Opsi Hosting

## 1. VPS (Virtual Private Server) - RECOMMENDED

**Platform:** DigitalOcean, Linode, Vultr, AWS EC2, Google Compute Engine

**Biaya:** $5-20/bulan (tergantung spec)

**Kelebihan:**
- ✅ Full control atas server
- ✅ Scalable (upgrade RAM/CPU kapan saja)
- ✅ Harga terjangkau untuk long-term
- ✅ Root access

**Kekurangan:**
- ❌ Butuh setup manual
- ❌ Butuh maintenance sendiri

---

### Setup VPS - Ubuntu 22.04 (Lengkap)

#### Step 1: Initial Server Setup

**Login ke VPS:**
```bash
ssh root@your-server-ip
```

**Update system:**
```bash
apt update && apt upgrade -y
```

**Create non-root user:**
```bash
adduser deployer
usermod -aG sudo deployer
```

**Setup SSH untuk user baru:**
```bash
rsync --archive --chown=deployer:deployer ~/.ssh /home/deployer
```

**Logout dan login sebagai deployer:**
```bash
exit
ssh deployer@your-server-ip
```

#### Step 2: Install Node.js 18 LTS

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs
node -v  # Verify: v18.x.x
npm -v
```

#### Step 3: Install PostgreSQL 15

```bash
sudo apt install -y postgresql postgresql-contrib

# Start PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database and user
sudo -u postgres psql
```

**Di PostgreSQL prompt:**
```sql
CREATE DATABASE thesis_db;
CREATE USER thesis_user WITH ENCRYPTED PASSWORD 'strong-password-here';
GRANT ALL PRIVILEGES ON DATABASE thesis_db TO thesis_user;
\q
```

**Allow local connections:**
```bash
sudo nano /etc/postgresql/15/main/pg_hba.conf
```

Tambahkan:
```
local   thesis_db    thesis_user                     md5
```

**Restart PostgreSQL:**
```bash
sudo systemctl restart postgresql
```

#### Step 4: Install Redis (Optional)

```bash
sudo apt install -y redis-server

# Configure Redis
sudo nano /etc/redis/redis.conf
```

Set:
```
supervised systemd
maxmemory 256mb
maxmemory-policy allkeys-lru
```

```bash
sudo systemctl restart redis
sudo systemctl enable redis
```

#### Step 5: Install Nginx

```bash
sudo apt install -y nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

#### Step 6: Deploy Application

**Clone repository:**
```bash
cd /var/www
sudo mkdir thesis-repo
sudo chown deployer:deployer thesis-repo
cd thesis-repo
git clone https://github.com/your-username/thesis-repo.git .
```

**Install dependencies:**
```bash
npm install --production
```

**Setup .env:**
```bash
cp .env.example .env
nano .env
```

Update dengan:
```env
NODE_ENV=production
DATABASE_URL="postgresql://thesis_user:strong-password-here@localhost:5432/thesis_db"
APP_URL=https://your-domain.com
# ... other variables
```

**Run migrations:**
```bash
npx prisma migrate deploy
```

**Create upload directory:**
```bash
mkdir -p uploads/theses
chmod 755 uploads
```

#### Step 7: Install PM2 (Process Manager)

```bash
sudo npm install -g pm2

# Start application
pm2 start npm --name "thesis-repo" -- start

# Save PM2 process list
pm2 save

# Setup PM2 to start on boot
pm2 startup
# Copy and run the command it outputs
```

**PM2 Commands:**
```bash
pm2 status              # Check status
pm2 logs thesis-repo    # View logs
pm2 restart thesis-repo # Restart app
pm2 stop thesis-repo    # Stop app
pm2 delete thesis-repo  # Remove from PM2
```

#### Step 8: Configure Nginx as Reverse Proxy

**Create Nginx config:**
```bash
sudo nano /etc/nginx/sites-available/thesis-repo
```

**Basic config (HTTP only):**
```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Client body size (untuk upload PDF max 50MB)
    client_max_body_size 50M;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/json application/xml+rss;

    # Proxy to Node.js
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

        # Timeout settings
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Serve static files directly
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

    # Block access to sensitive files
    location ~ /\. {
        deny all;
    }

    location ~ \.(env|log|md)$ {
        deny all;
    }
}
```

**Enable site:**
```bash
sudo ln -s /etc/nginx/sites-available/thesis-repo /etc/nginx/sites-enabled/
sudo nginx -t  # Test configuration
sudo systemctl reload nginx
```

#### Step 9: Setup SSL dengan Let's Encrypt (HTTPS)

**Install Certbot:**
```bash
sudo apt install -y certbot python3-certbot-nginx
```

**Obtain SSL certificate:**
```bash
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

Ikuti prompts:
- Enter email address
- Agree to terms
- Choose redirect HTTP to HTTPS (option 2)

**Auto-renewal (sudah otomatis, tapi bisa test):**
```bash
sudo certbot renew --dry-run
```

**Nginx config akan otomatis update menjadi:**
```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # ... rest of config
}

server {
    listen 80;
    server_name your-domain.com www.your-domain.com;
    return 301 https://$server_name$request_uri;
}
```

#### Step 10: Setup Firewall

```bash
# Allow SSH, HTTP, HTTPS
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

#### Step 11: Setup Automatic Backups

**Create backup script:**
```bash
sudo nano /usr/local/bin/backup-thesis-repo.sh
```

```bash
#!/bin/bash

BACKUP_DIR="/var/backups/thesis-repo"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup database
pg_dump -U thesis_user thesis_db > $BACKUP_DIR/db_backup_$DATE.sql

# Backup uploads
tar -czf $BACKUP_DIR/uploads_backup_$DATE.tar.gz /var/www/thesis-repo/uploads

# Backup .env
cp /var/www/thesis-repo/.env $BACKUP_DIR/env_backup_$DATE

# Delete backups older than 7 days
find $BACKUP_DIR -name "*.sql" -mtime +7 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +7 -delete

echo "Backup completed: $DATE"
```

**Make executable:**
```bash
sudo chmod +x /usr/local/bin/backup-thesis-repo.sh
```

**Setup cron job (daily at 2 AM):**
```bash
sudo crontab -e
```

Add:
```
0 2 * * * /usr/local/bin/backup-thesis-repo.sh >> /var/log/thesis-backup.log 2>&1
```

#### Step 12: Monitoring Setup

**Install htop untuk monitoring:**
```bash
sudo apt install -y htop
```

**Setup log rotation:**
```bash
sudo nano /etc/logrotate.d/thesis-repo
```

```
/var/www/thesis-repo/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    missingok
    sharedscripts
    postrotate
        pm2 reloadLogs
    endscript
}
```

### VPS Providers Comparison

| Provider | Entry Plan | RAM | Storage | Bandwidth | Price/mo |
|----------|-----------|-----|---------|-----------|----------|
| **DigitalOcean** | Basic Droplet | 2 GB | 50 GB SSD | 2 TB | $12 |
| **Linode** | Nanode | 1 GB | 25 GB SSD | 1 TB | $5 |
| **Vultr** | Regular Performance | 2 GB | 55 GB SSD | 2 TB | $12 |
| **Hetzner** | CX21 | 4 GB | 40 GB SSD | 20 TB | €5.83 |
| **AWS EC2** | t3.small | 2 GB | 20 GB | Pay-as-go | ~$17 |

**Rekomendasi:** DigitalOcean atau Hetzner untuk value terbaik.

---

## 2. PaaS (Platform as a Service) - EASIEST

**Platform:** Railway, Render, Heroku, Fly.io

**Biaya:** $5-25/bulan

**Kelebihan:**
- ✅ Setup sangat mudah (no server management)
- ✅ Auto-scaling
- ✅ Built-in database options
- ✅ Free SSL
- ✅ Git-based deployment

**Kekurangan:**
- ❌ Lebih mahal untuk long-term
- ❌ Limited control
- ❌ Vendor lock-in

---

### Deployment ke Railway.app

**Step 1: Prepare Repository**

**Create `railway.json`:**
```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS",
    "buildCommand": "npm install && npx prisma generate && npx prisma migrate deploy"
  },
  "deploy": {
    "startCommand": "npm start",
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

**Create `Procfile`:**
```
web: npm start
```

**Update `package.json` scripts:**
```json
{
  "scripts": {
    "start": "node server.js",
    "build": "npx prisma generate",
    "postinstall": "npx prisma generate"
  }
}
```

**Step 2: Deploy**

1. Buat akun di https://railway.app
2. Click "New Project" → "Deploy from GitHub"
3. Authorize Railway ke GitHub repo Anda
4. Select repository
5. Railway akan auto-detect Node.js app

**Step 3: Add PostgreSQL Database**

1. Di project dashboard, click "New" → "Database" → "Add PostgreSQL"
2. Railway akan auto-create `DATABASE_URL` environment variable

**Step 4: Set Environment Variables**

Click "Variables" tab, tambahkan:
```
NODE_ENV=production
SESSION_SECRET=your-random-secret
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
APP_URL=${{RAILWAY_PUBLIC_DOMAIN}}
```

**Step 5: Add Custom Domain (Optional)**

1. Click "Settings" → "Domains"
2. Add custom domain
3. Update DNS records sesuai instruksi Railway

**Biaya Railway:**
- Starter: $5/month (500 hours)
- Developer: $20/month (unlimited)
- PostgreSQL: Included in plan

---

### Deployment ke Render.com

**Step 1: Create `render.yaml`**

```yaml
services:
  - type: web
    name: thesis-repo
    env: node
    region: singapore
    plan: starter
    buildCommand: npm install && npx prisma generate && npx prisma migrate deploy
    startCommand: npm start
    envVars:
      - key: NODE_ENV
        value: production
      - key: DATABASE_URL
        fromDatabase:
          name: thesis-db
          property: connectionString
      - key: SESSION_SECRET
        generateValue: true
      - key: APP_URL
        sync: false
    healthCheckPath: /health

databases:
  - name: thesis-db
    databaseName: thesis_db
    user: thesis_user
    region: singapore
    plan: starter
```

**Step 2: Deploy**

1. Push `render.yaml` ke GitHub
2. Buka https://render.com
3. Click "New" → "Blueprint"
4. Connect GitHub repo
5. Render akan auto-deploy berdasarkan `render.yaml`

**Biaya Render:**
- Web Service: $7/month (starter)
- PostgreSQL: $7/month (starter)
- **Total: $14/month**

---

### Deployment ke Heroku

> **Note:** Heroku menghapus free tier November 2022. Starting price $7/month.

**Step 1: Install Heroku CLI**

```bash
curl https://cli-assets.heroku.com/install.sh | sh
heroku login
```

**Step 2: Create Heroku App**

```bash
heroku create thesis-repo-app
```

**Step 3: Add PostgreSQL**

```bash
heroku addons:create heroku-postgresql:mini
```

**Step 4: Set Environment Variables**

```bash
heroku config:set NODE_ENV=production
heroku config:set SESSION_SECRET=$(openssl rand -hex 32)
heroku config:set SMTP_HOST=smtp.gmail.com
heroku config:set SMTP_USER=your-email@gmail.com
heroku config:set SMTP_PASS=your-app-password
```

**Step 5: Create `Procfile`**

```
web: npm start
release: npx prisma migrate deploy
```

**Step 6: Deploy**

```bash
git push heroku main
```

**Step 7: Open App**

```bash
heroku open
```

**Biaya Heroku:**
- Eco Dynos: $5/month
- PostgreSQL Mini: $5/month
- **Total: $10/month**

---

## 3. Docker Deployment

**Kelebihan:**
- ✅ Consistent environment
- ✅ Easy to replicate
- ✅ Scalable dengan orchestration (Kubernetes)

**Kekurangan:**
- ❌ Butuh Docker knowledge
- ❌ Overhead resources

---

### Docker Setup

**Create `Dockerfile`:**

```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy prisma schema
COPY prisma ./prisma

# Generate Prisma Client
RUN npx prisma generate

# Copy application code
COPY . .

# Production image
FROM node:18-alpine

WORKDIR /app

# Copy from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY . .

# Create uploads directory
RUN mkdir -p uploads/theses && chown -R node:node uploads

# Use non-root user
USER node

EXPOSE 3000

CMD ["npm", "start"]
```

**Create `docker-compose.yml`:**

```yaml
version: '3.8'

services:
  app:
    build: .
    container_name: thesis-repo-app
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://thesis_user:thesis_password@postgres:5432/thesis_db
      - REDIS_URL=redis://redis:6379
      - SESSION_SECRET=${SESSION_SECRET}
      - APP_URL=${APP_URL}
    volumes:
      - ./uploads:/app/uploads
    depends_on:
      - postgres
      - redis
    restart: unless-stopped

  postgres:
    image: postgres:15-alpine
    container_name: thesis-repo-db
    environment:
      - POSTGRES_USER=thesis_user
      - POSTGRES_PASSWORD=thesis_password
      - POSTGRES_DB=thesis_db
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    container_name: thesis-repo-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    container_name: thesis-repo-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
      - ./uploads:/var/www/uploads:ro
    depends_on:
      - app
    restart: unless-stopped

volumes:
  postgres_data:
  redis_data:
```

**Create `.env` for Docker:**

```env
SESSION_SECRET=your-secret-here
APP_URL=https://your-domain.com
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Create `nginx.conf` for Docker:**

```nginx
events {
    worker_connections 1024;
}

http {
    upstream app {
        server app:3000;
    }

    server {
        listen 80;
        server_name your-domain.com;

        client_max_body_size 50M;

        location / {
            proxy_pass http://app;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }

        location /uploads {
            alias /var/www/uploads;
            expires 30d;
        }
    }
}
```

**Deploy:**

```bash
# Build and start
docker-compose up -d

# Run migrations
docker-compose exec app npx prisma migrate deploy

# View logs
docker-compose logs -f app

# Stop
docker-compose down

# Rebuild after changes
docker-compose up -d --build
```

---

## 4. Cloud Platforms (AWS, GCP, Azure)

### AWS Deployment (Elastic Beanstalk)

**Step 1: Install EB CLI**

```bash
pip install awsebcli
```

**Step 2: Initialize**

```bash
eb init -p node.js-18 thesis-repo
```

**Step 3: Create `.ebextensions/01-nodejs.config`**

```yaml
option_settings:
  aws:elasticbeanstalk:container:nodejs:
    NodeCommand: "npm start"
  aws:elasticbeanstalk:application:environment:
    NODE_ENV: production
```

**Step 4: Deploy**

```bash
eb create thesis-repo-env
eb deploy
```

**Step 5: Add RDS Database**

```bash
eb create --database --database.engine postgres
```

**Biaya AWS:**
- t3.small instance: ~$17/month
- RDS PostgreSQL (db.t3.micro): ~$15/month
- **Total: ~$32/month**

---

### Google Cloud Platform (App Engine)

**Create `app.yaml`:**

```yaml
runtime: nodejs18

env_variables:
  NODE_ENV: production

automatic_scaling:
  min_instances: 1
  max_instances: 10

resources:
  cpu: 1
  memory_gb: 2
  disk_size_gb: 10
```

**Deploy:**

```bash
gcloud app deploy
```

---

## 5. Shared Hosting (cPanel)

**Platform:** Hostinger, Niagahoster, Rumahweb

**Biaya:** Rp 20.000 - 100.000/bulan

**Kelebihan:**
- ✅ Sangat murah
- ✅ cPanel GUI

**Kekurangan:**
- ❌ Shared resources (lambat)
- ❌ Limited Node.js support
- ❌ Tidak cocok untuk production

**Cara Deploy (jika hosting support Node.js):**

1. Upload files via FTP/File Manager
2. Install dependencies via SSH:
   ```bash
   npm install --production
   ```
3. Setup database PostgreSQL di cPanel
4. Configure `.htaccess` untuk proxy:
   ```apache
   RewriteEngine On
   RewriteRule ^$ http://127.0.0.1:3000/ [P,L]
   RewriteCond %{REQUEST_FILENAME} !-f
   RewriteCond %{REQUEST_FILENAME} !-d
   RewriteRule ^(.*)$ http://127.0.0.1:3000/$1 [P,L]
   ```
5. Setup aplikasi Node.js via "Setup Node.js App" di cPanel

**⚠️ Warning:** Tidak direkomendasikan untuk production. Gunakan VPS minimal.

---

## 6. On-Premise Server

**Untuk institusi dengan server sendiri**

**Setup sama seperti VPS**, tapi dengan considerations tambahan:

### Network Setup

**Configure static IP:**
```bash
sudo nano /etc/netplan/00-installer-config.yaml
```

```yaml
network:
  version: 2
  ethernets:
    eth0:
      addresses:
        - 192.168.1.100/24
      gateway4: 192.168.1.1
      nameservers:
        addresses: [8.8.8.8, 8.8.4.4]
```

```bash
sudo netplan apply
```

**Port forwarding di router:**
- Port 80 (HTTP) → Server IP
- Port 443 (HTTPS) → Server IP

**Dynamic DNS (jika IP publik tidak static):**
- Gunakan No-IP, DuckDNS, atau Cloudflare

### Hardware Recommendations

**Minimum Server Spec:**
- CPU: Intel Xeon atau equivalent
- RAM: 8 GB
- Storage: 500 GB HDD/SSD
- Network: 100 Mbps

**UPS:** Wajib untuk mencegah data loss saat mati lampu

---

## 7. Vercel (Serverless) - NOT RECOMMENDED

**Platform:** Vercel (vercel.com)

**Biaya:** $20-60/bulan (dengan dependencies)

> ⚠️ **PENTING:** Vercel **BISA** digunakan tapi **TIDAK DIREKOMENDASIKAN** untuk aplikasi ini karena banyak keterbatasan dan butuh refactor signifikan.

### Kenapa Tidak Cocok?

**❌ Masalah Utama:**

1. **Serverless/Stateless Architecture**
   - Tidak ada persistent storage untuk file uploads
   - File PDF yang diupload akan **HILANG** setelah deployment baru
   - Harus pakai external storage (S3, Cloudflare R2, Vercel Blob)

2. **Tidak Mendukung Long-Running Processes**
   - Cron jobs untuk auto-release embargo tidak bisa jalan
   - PM2 atau background workers tidak didukung
   - Perlu external cron service (Vercel Cron paid, GitHub Actions)

3. **Serverless Function Timeout**
   - Max 10 detik (Hobby plan) - GRATIS
   - Max 60 detik (Pro plan) - $20/month
   - Upload PDF besar (>10MB) bisa timeout

4. **Database Limitations**
   - Harus pakai external database
   - Connection pooling issues (serverless nature)
   - Cold starts bisa lambat

5. **Session Management**
   - Express sessions tidak optimal di serverless
   - Perlu pakai Redis atau database-backed sessions

6. **Cost Structure**
   - Lebih mahal dibanding VPS/PaaS tradisional
   - Biaya: Vercel Pro ($20) + Vercel Postgres ($20) + S3 (~$10) = **$50+/month**

### ⚠️ Rekomendasi

**Jangan pakai Vercel untuk aplikasi ini.** Gunakan alternatif:

| Alternative | Cost | Why Better |
|-------------|------|------------|
| **Railway** | $10-20/mo | Native file storage, cron jobs, easier setup |
| **Render** | $14/mo | Persistent disks, traditional Node.js support |
| **VPS** | $5-12/mo | Full control, cheapest, no limitations |

**Vercel cocok untuk:** Next.js, Static Sites, Jamstack, Frontend apps - **BUKAN** untuk traditional backend dengan file uploads.

---

### Setup Vercel (Jika Tetap Mau Pakai)

> **Note:** Requires significant code refactoring!

#### Prerequisites

1. **AWS S3 Account** (untuk file storage)
2. **External Database** (Vercel Postgres, Supabase, Neon)
3. **Vercel Pro Plan** ($20/month untuk 60s timeout)

---

#### Step 1: Install Vercel CLI

```bash
npm i -g vercel
vercel login
```

#### Step 2: Create `vercel.json`

```json
{
  "version": 2,
  "builds": [
    {
      "src": "server.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "server.js"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  },
  "functions": {
    "server.js": {
      "maxDuration": 60,
      "memory": 1024
    }
  }
}
```

#### Step 3: Modify `server.js` for Serverless

```javascript
const express = require('express');
const app = express();

// ... existing middleware and routes

// Export untuk Vercel (serverless)
module.exports = app;

// Only listen if NOT in Vercel environment
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
```

#### Step 4: Setup AWS S3 for File Storage

**Install dependencies:**
```bash
npm install @aws-sdk/client-s3 @aws-sdk/lib-storage multer-s3
```

**Create `src/config/s3.js`:**
```javascript
const { S3Client } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

module.exports = s3Client;
```

**Update upload middleware (`src/middleware/upload.js`):**
```javascript
const multer = require('multer');
const multerS3 = require('multer-s3');
const s3Client = require('../config/s3');

const upload = multer({
  storage: multerS3({
    s3: s3Client,
    bucket: process.env.S3_BUCKET_NAME,
    acl: 'private',
    contentType: multerS3.AUTO_CONTENT_TYPE,
    key: function (req, file, cb) {
      const filename = `theses/${Date.now()}-${file.originalname}`;
      cb(null, filename);
    }
  }),
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files allowed'));
    }
  }
});

module.exports = upload;
```

**Update file download logic:**
```javascript
const { GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const s3Client = require('../config/s3');

// Generate presigned URL untuk download
async function getDownloadUrl(fileKey) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: fileKey
  });

  // URL valid for 1 hour
  const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
  return url;
}
```

#### Step 5: Setup External Database

**Option A: Vercel Postgres**

1. Di Vercel Dashboard → Storage → Create Database → Postgres
2. Copy connection string
3. Add to environment variables

**Option B: Supabase (Recommended - Free tier)**

1. Buat akun di https://supabase.com
2. Create new project
3. Copy `DATABASE_URL` dari Settings → Database
4. Add connection pooling:
   ```env
   DATABASE_URL="postgresql://user:pass@db.xxx.supabase.co:5432/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://user:pass@db.xxx.supabase.co:5432/postgres"
   ```

**Update `prisma/schema.prisma`:**
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  directUrl = env("DIRECT_URL") // For migrations
}
```

#### Step 6: Setup External Cron for Embargo Release

**Create `api/cron/release-embargoes.js`:**
```javascript
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

module.exports = async (req, res) => {
  // Verify cron secret
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const now = new Date();

    // Update expired embargoes
    const result = await prisma.thesis.updateMany({
      where: {
        accessLevel: 'EMBARGOED',
        embargoDate: {
          lte: now
        }
      },
      data: {
        accessLevel: 'PUBLIC'
      }
    });

    res.json({
      success: true,
      message: `Released ${result.count} embargoed theses`
    });
  } catch (error) {
    console.error('Cron error:', error);
    res.status(500).json({ error: error.message });
  }
};
```

**Create `vercel.json` cron config:**
```json
{
  "crons": [
    {
      "path": "/api/cron/release-embargoes",
      "schedule": "0 0 * * *"
    }
  ]
}
```

> **Note:** Vercel Cron requires Pro plan ($20/month)

**Alternative: GitHub Actions (Free)**

**Create `.github/workflows/cron-embargo.yml`:**
```yaml
name: Release Embargoes Cron

on:
  schedule:
    - cron: '0 0 * * *'  # Daily at midnight UTC
  workflow_dispatch:  # Manual trigger

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - name: Call Cron Endpoint
        run: |
          curl -X POST https://your-app.vercel.app/api/cron/release-embargoes \
               -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"
```

#### Step 7: Set Environment Variables

```bash
# Vercel CLI
vercel env add DATABASE_URL
vercel env add DIRECT_URL
vercel env add AWS_ACCESS_KEY_ID
vercel env add AWS_SECRET_ACCESS_KEY
vercel env add AWS_REGION
vercel env add S3_BUCKET_NAME
vercel env add SESSION_SECRET
vercel env add CRON_SECRET
vercel env add SMTP_HOST
vercel env add SMTP_USER
vercel env add SMTP_PASS
```

Or via Vercel Dashboard:
1. Project Settings → Environment Variables
2. Add all variables for Production, Preview, Development

#### Step 8: Update Session Store

**Install Redis-backed sessions:**
```bash
npm install connect-redis ioredis
```

**Update session config:**
```javascript
const session = require('express-session');
const RedisStore = require('connect-redis').default;
const Redis = require('ioredis');

const redisClient = new Redis(process.env.REDIS_URL);

app.use(session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: true,
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));
```

**Redis Options:**
- Upstash Redis (Serverless): $10/month
- Redis Cloud (Free tier): 30MB
- Vercel KV: Included in Pro plan

#### Step 9: Deploy

```bash
# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

#### Step 10: Run Migrations

```bash
# From local machine
DATABASE_URL="your-production-db-url" npx prisma migrate deploy
```

Or setup in `package.json`:
```json
{
  "scripts": {
    "vercel-build": "npx prisma generate && npx prisma migrate deploy"
  }
}
```

---

### Cost Breakdown (Vercel Setup)

| Service | Provider | Cost/mo | Notes |
|---------|----------|---------|-------|
| **Hosting** | Vercel Pro | $20 | Required for 60s timeout |
| **Database** | Vercel Postgres | $20 | Or Supabase free |
| **File Storage** | AWS S3 | $5-20 | Depends on usage |
| **Redis** | Upstash | $10 | For sessions |
| **Cron** | Vercel Cron | Included | In Pro plan |
| **Total** | | **$55-70** | Per month |

**VS alternatives:**
- Railway: $10-20/month (all-in-one)
- Render: $14/month (all-in-one)
- VPS: $5-12/month (all-in-one)

---

### Limitations yang Tetap Ada

1. ❌ **Cold Starts**: First request setelah idle bisa lambat (1-3 detik)
2. ❌ **Complexity**: Butuh maintain external services (S3, Redis, Database)
3. ❌ **Cost**: 3-5x lebih mahal dari VPS
4. ❌ **Debugging**: Lebih sulit debug serverless issues
5. ❌ **File Size**: Deployment size limit 250MB
6. ❌ **Execution Limit**: Max 60 detik per request (Pro plan)

---

### Testing Vercel Deployment

**1. Test file upload:**
```bash
curl -X POST https://your-app.vercel.app/api/theses/upload \
  -H "Content-Type: multipart/form-data" \
  -F "file=@test.pdf" \
  -F "title=Test Thesis"
```

**2. Test cron endpoint:**
```bash
curl -X POST https://your-app.vercel.app/api/cron/release-embargoes \
  -H "Authorization: Bearer your-cron-secret"
```

**3. Monitor logs:**
```bash
vercel logs your-app.vercel.app
```

---

### Migration Path (Jika Mau Pindah dari VPS ke Vercel)

**Not recommended, tapi kalau terpaksa:**

1. **Backup database:**
   ```bash
   pg_dump thesis_db > backup.sql
   ```

2. **Upload files ke S3:**
   ```bash
   aws s3 sync ./uploads s3://your-bucket/uploads/
   ```

3. **Restore database ke Vercel Postgres:**
   ```bash
   psql $DATABASE_URL < backup.sql
   ```

4. **Update all file paths** di database ke S3 keys

5. **Deploy to Vercel**

6. **Test thoroughly** sebelum switch DNS

---

### Kesimpulan Vercel

| Aspect | Rating | Notes |
|--------|--------|-------|
| **Ease of Setup** | 🔴 Hard | Butuh refactor banyak kode |
| **Cost** | 🔴 Expensive | $50-70/month |
| **Maintenance** | 🟡 Medium | Managed services, tapi banyak |
| **Performance** | 🟡 Medium | Cold starts, regional |
| **Recommended?** | ❌ **NO** | Use Railway, Render, or VPS |

### 🎯 Final Recommendation

**JANGAN pakai Vercel** untuk aplikasi ini. Vercel bagus untuk:
- ✅ Next.js applications
- ✅ Static websites
- ✅ Jamstack apps
- ✅ Frontend-only projects
- ✅ API routes tanpa file uploads

**TIDAK cocok untuk:**
- ❌ Traditional Node.js + Express apps
- ❌ Apps dengan file uploads yang banyak
- ❌ Apps butuh background jobs
- ❌ Long-running processes
- ❌ Budget-constrained projects

**Gunakan ini instead:**

1. **Railway** ($10-20/mo) - Easiest, best value
2. **VPS** ($5-12/mo) - Cheapest, full control
3. **Render** ($14/mo) - Good balance

---

## Post-Deployment

### 1. Health Check Endpoint

**Add ke aplikasi:**

```javascript
// routes/healthRoutes.js
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: 'connected' // bisa tambah actual DB check
  });
});
```

### 2. Setup Monitoring

**UptimeRobot (Free):**
1. Buat akun di https://uptimerobot.com
2. Add monitor untuk domain Anda
3. Set alert via email jika down

**Alternative: Pingdom, StatusCake**

### 3. Performance Optimization

**Enable compression di Nginx:**
```nginx
gzip on;
gzip_types text/plain text/css application/json application/javascript;
```

**Enable caching:**
```nginx
location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
    expires 7d;
}
```

### 4. Security Hardening

**Install fail2ban:**
```bash
sudo apt install fail2ban
sudo systemctl enable fail2ban
```

**Configure fail2ban for Nginx:**
```bash
sudo nano /etc/fail2ban/jail.local
```

```ini
[nginx-http-auth]
enabled = true

[nginx-noscript]
enabled = true

[nginx-badbots]
enabled = true
```

**Setup automatic security updates:**
```bash
sudo apt install unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

### 5. Backup Strategy

**3-2-1 Backup Rule:**
- 3 copies of data
- 2 different media
- 1 offsite backup

**Recommended:**
1. **Local backups** (daily via cron)
2. **Cloud backups** (weekly ke S3/Google Cloud Storage)
3. **Offsite backups** (monthly ke external drive)

**Automated cloud backup script:**

```bash
#!/bin/bash

# Install AWS CLI: sudo apt install awscli
# Configure: aws configure

BACKUP_DIR="/var/backups/thesis-repo"
DATE=$(date +%Y%m%d)
S3_BUCKET="s3://your-bucket-name/thesis-backups"

# Create backup
pg_dump -U thesis_user thesis_db > $BACKUP_DIR/db_$DATE.sql
tar -czf $BACKUP_DIR/uploads_$DATE.tar.gz /var/www/thesis-repo/uploads

# Upload to S3
aws s3 cp $BACKUP_DIR/db_$DATE.sql $S3_BUCKET/
aws s3 cp $BACKUP_DIR/uploads_$DATE.tar.gz $S3_BUCKET/

# Delete local backups older than 3 days
find $BACKUP_DIR -name "*.sql" -mtime +3 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +3 -delete
```

---

## Monitoring & Maintenance

### Application Monitoring

**PM2 Monitoring:**
```bash
pm2 monit  # Real-time monitoring
pm2 list   # Process list
```

**System Monitoring:**
```bash
htop       # CPU, RAM usage
df -h      # Disk usage
free -h    # Memory usage
```

### Log Management

**View logs:**
```bash
# PM2 logs
pm2 logs thesis-repo

# Nginx access logs
sudo tail -f /var/log/nginx/access.log

# Nginx error logs
sudo tail -f /var/log/nginx/error.log

# PostgreSQL logs
sudo tail -f /var/log/postgresql/postgresql-15-main.log
```

**Analyze logs dengan GoAccess:**
```bash
sudo apt install goaccess
goaccess /var/log/nginx/access.log -o /var/www/html/report.html --log-format=COMBINED
```

### Maintenance Checklist

**Daily:**
- [ ] Check application uptime (automated via UptimeRobot)
- [ ] Check disk space: `df -h`

**Weekly:**
- [ ] Review error logs
- [ ] Check backup success
- [ ] Monitor database size
- [ ] Review slow queries

**Monthly:**
- [ ] Update system packages: `sudo apt update && sudo apt upgrade`
- [ ] Review security updates
- [ ] Test backup restore
- [ ] Clean old logs: `sudo journalctl --vacuum-time=30d`
- [ ] Verify SSL certificate expiry

**Quarterly:**
- [ ] Security audit
- [ ] Performance review
- [ ] Scale resources jika perlu

---

## Troubleshooting

### Common Issues

#### 1. Application Won't Start

**Check logs:**
```bash
pm2 logs thesis-repo --lines 100
```

**Common causes:**
- Missing environment variables
- Database connection failed
- Port already in use

**Solutions:**
```bash
# Check if port 3000 is in use
sudo lsof -i :3000

# Kill process
kill -9 <PID>

# Verify DATABASE_URL
pm2 env 0
```

#### 2. 502 Bad Gateway (Nginx)

**Causes:**
- Application not running
- Nginx config error

**Solutions:**
```bash
# Check if app is running
pm2 status

# Check Nginx config
sudo nginx -t

# Restart services
pm2 restart thesis-repo
sudo systemctl restart nginx
```

#### 3. Database Connection Errors

**Check PostgreSQL status:**
```bash
sudo systemctl status postgresql
```

**Test connection:**
```bash
psql -U thesis_user -d thesis_db -h localhost
```

**Common fixes:**
```bash
# Restart PostgreSQL
sudo systemctl restart postgresql

# Check pg_hba.conf permissions
sudo nano /etc/postgresql/15/main/pg_hba.conf
```

#### 4. Upload Fails

**Check permissions:**
```bash
ls -la /var/www/thesis-repo/uploads
```

**Fix permissions:**
```bash
sudo chown -R deployer:deployer /var/www/thesis-repo/uploads
chmod 755 /var/www/thesis-repo/uploads
```

**Check Nginx client_max_body_size:**
```bash
sudo nano /etc/nginx/sites-available/thesis-repo
```

Ensure:
```nginx
client_max_body_size 50M;
```

#### 5. Out of Memory

**Check memory usage:**
```bash
free -h
htop
```

**Solutions:**
- Add swap space
- Upgrade RAM
- Optimize application (reduce workers)

**Add swap:**
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Make permanent
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

#### 6. SSL Certificate Issues

**Check certificate:**
```bash
sudo certbot certificates
```

**Renew manually:**
```bash
sudo certbot renew --force-renewal
sudo systemctl reload nginx
```

---

## Comparison Table

| Hosting Type | Setup Difficulty | Monthly Cost | Control | Scalability | Recommended For |
|--------------|------------------|--------------|---------|-------------|-----------------|
| **VPS** | Medium | $5-20 | Full | High | Production, Long-term |
| **PaaS** | Easy | $10-25 | Limited | Very High | Quick launch, Startups |
| **Docker** | Medium-Hard | Varies | Full | Very High | DevOps teams |
| **Cloud (AWS/GCP)** | Medium | $30-100+ | High | Very High | Enterprise |
| **Shared Hosting** | Easy | $2-10 | Very Limited | Low | Development only |
| **On-Premise** | Hard | Hardware cost | Full | Medium | Institutions |
| **Vercel** | Hard | $50-70 | Limited | Very High | Frontend/Next.js only |

---

## Recommended Setup by Use Case

### 1. Development/Testing
**Platform:** Railway atau Render
**Reason:** Quick setup, free tier available
**Cost:** $0-10/month

### 2. Small Institution (<1000 thesis)
**Platform:** DigitalOcean VPS (2GB)
**Reason:** Cost-effective, full control
**Cost:** $12/month

### 3. Medium Institution (1000-10000 thesis)
**Platform:** DigitalOcean VPS (4GB) atau Railway Pro
**Reason:** Better performance, scalable
**Cost:** $24-48/month

### 4. Large Institution (>10000 thesis)
**Platform:** AWS Elastic Beanstalk atau On-Premise
**Reason:** High performance, enterprise support
**Cost:** $100+/month atau one-time hardware

### 5. Open Source Project
**Platform:** Railway atau Fly.io
**Reason:** Generous free tier, easy CI/CD
**Cost:** $0-20/month

---

## Next Steps

Setelah deploy:

1. ✅ Verify semua fitur berfungsi
2. ✅ Setup monitoring (UptimeRobot)
3. ✅ Configure automatic backups
4. ✅ Setup CDN untuk static files (optional - Cloudflare)
5. ✅ Load testing (dengan Apache Bench atau k6)
6. ✅ Create runbook untuk common issues
7. ✅ Document credentials di password manager

---

## Support

**Questions?**
Email: gusnaldikrist@gmail.com

**Repository Issues:**
https://github.com/your-username/thesis-repo/issues

---

**Last Updated:** November 2025
**Version:** 1.0
