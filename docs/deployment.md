# Deployment Guide

This document outlines the recommended deployment workflows for different hosting targets. Adjust commands to match your infrastructure and CI/CD tooling.

## 1. Railway / Render (PaaS)

### Prerequisites
- Railway/Render account
- PostgreSQL add-on or external database URL
- (Optional) Redis add-on for caching

### Steps
1. Fork or clone the repository and push it to your Git provider.
2. Create a new project/service on Railway or Render and connect the repository.
3. Configure environment variables via the dashboard (copy from `.env.example`).
4. Provision PostgreSQL (and Redis if desired) and update `DATABASE_URL` / `REDIS_URL`.
5. Set build & start commands:
   - Build: `npm install && npx prisma migrate deploy && npx prisma generate`
   - Start: `npm start`
6. Deploy. Monitor logs to ensure migrations run successfully.
7. (Optional) Seed the database by running `npm run seed` through the platform shell.

## 2. Virtual Private Server (DigitalOcean, Linode, etc.)

### Server Setup
1. Provision an Ubuntu 22.04+ droplet with at least 2GB RAM.
2. Install dependencies:
   ```bash
   sudo apt update
   sudo apt install -y build-essential curl nginx postgresql-client
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt install -y nodejs
   ```
3. Install PM2 (process manager) globally: `sudo npm install -g pm2`.
4. Clone the repository to `/var/www/thesis-repo` (or similar) and `cd` into it.
5. Run `npm install`, `npx prisma migrate deploy`, and `npx prisma generate`.
6. Create a `.env` file with production values.
7. Start the app with PM2:
   ```bash
   pm2 start server.js --name thesis-repo
   pm2 save
   ```
8. Configure Nginx as a reverse proxy with HTTPS (Let’s Encrypt via Certbot). Example snippet:
   ```nginx
   server {
     server_name repository.example.edu;

     location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
     }

     listen 80;
   }
   ```
9. Run Certbot to obtain and auto-renew certificates:
   ```bash
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d repository.example.edu
   ```
10. Enable automatic restarts: `pm2 startup systemd`.

## 3. AWS / GCP (Enterprise)

### Suggested Architecture
- **Compute:** AWS ECS/Fargate, EC2, or GCP Cloud Run/GKE.
- **Database:** Amazon RDS for PostgreSQL / Cloud SQL for PostgreSQL.
- **Cache:** AWS ElastiCache Redis / Memorystore Redis.
- **Storage:** S3/Cloud Storage for long-term file retention (sync uploads via background job).
- **Load Balancer:** ALB/ELB or GCP HTTPS Load Balancer with TLS termination.
- **Secrets:** AWS Secrets Manager / GCP Secret Manager.

### Deployment Pipeline
1. Build container image with multi-stage Dockerfile (install dependencies, run `npx prisma generate`, copy source).
2. Execute migrations during deployment (e.g., dedicated migration task or entrypoint hook running `npx prisma migrate deploy`).
3. Configure autoscaling policies and health checks on `/health` (implement as needed).
4. Use CloudWatch/Stackdriver for log aggregation and alerts.
5. Store uploaded PDFs on a shared volume or object storage. Update `FILE_STORAGE_BASE_PATH` (if introduced) or mount network storage.

## Environment Configuration Checklist
- `NODE_ENV=production` ⚠️ **REQUIRED** - enables HSTS and security features
- `SESSION_SECRET` & `COOKIE_SECRET` set to strong values
- `STATS_SALT` unique per deployment
- `TRUST_PROXY=true` ⚠️ **REQUIRED** when behind reverse proxy (Nginx, load balancers, CDN)
- `REDIS_URL` for cache clusters
- `EMBARGO_CRON_SCHEDULE` adjusted to server timezone requirements

### ⚠️ Critical Production Settings
**Before deploying with HTTPS/reverse proxy, you MUST set:**
```bash
NODE_ENV=production
TRUST_PROXY=true
```
**Why this matters:**
- `NODE_ENV=production` enables HSTS (forces HTTPS) and optimizes security headers
- `TRUST_PROXY=true` ensures correct IP detection, protocols, and rate limiting behind proxy
- Without these, the app may have SSL redirect issues or broken rate limiting

## Database Setup
1. Create PostgreSQL database/user with limited privileges.
2. Grant required permissions (`CREATE`, `CONNECT`, `TEMP` at minimum).
3. Run migrations: `npx prisma migrate deploy`.
4. (Optional) Execute seed data: `npm run seed`.
5. Schedule automated backups (platform-specific tools or `pg_dump`).

## Domain & SSL
- Configure DNS A/AAAA records pointing to your server/load balancer.
- Ensure HTTP to HTTPS redirects through Nginx/ALB.
- Use Let’s Encrypt, AWS ACM, or managed certificates for TLS.

## Monitoring & Observability
- Enable Prisma slow query logs (`PRISMA_LOG_QUERIES=true` during diagnostics).
- Ship application logs via Winston transports (e.g., CloudWatch, LogDNA).
- Track cron job execution outcomes (embargo releases) in monitoring dashboards.
- Configure uptime checks (StatusCake, Pingdom, or Cloud provider).

## Post-Deployment Checklist
- ✅ Admin account created and secure
- ✅ Email notifications configured (if SMTP is used)
- ✅ Backups verified
- ✅ Rate limits validated
- ✅ Security headers (Helmet) confirmed via [securityheaders.com](https://securityheaders.com/)
- ✅ Public pages indexed appropriately (update `robots.txt` if required)
