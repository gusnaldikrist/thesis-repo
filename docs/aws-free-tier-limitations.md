# AWS Free Tier - Batasan dan Hal yang Perlu Diperhatikan

> Panduan lengkap untuk menghindari tagihan tak terduga dan maksimalkan penggunaan AWS Free Tier

## Daftar Isi

- [Overview Free Tier](#overview-free-tier)
- [Batasan per Service](#batasan-per-service)
- [Monitoring Penggunaan](#monitoring-penggunaan)
- [Hal yang Harus Dihindari](#hal-yang-harus-dihindari)
- [Tips Hemat Biaya](#tips-hemat-biaya)
- [Billing Alerts](#billing-alerts)
- [Tanda-tanda Melebihi Quota](#tanda-tanda-melebihi-quota)
- [Skenario Biaya Tak Terduga](#skenario-biaya-tak-terduga)
- [Checklist Keamanan Finansial](#checklist-keamanan-finansial)

---

## Overview Free Tier

AWS Free Tier memiliki 3 jenis penawaran:

### 1. Always Free
Layanan yang gratis selamanya (tidak ada batas waktu):
- Lambda: 1 juta requests/bulan
- DynamoDB: 25GB storage
- CloudWatch: 10 custom metrics

### 2. 12 Months Free (Yang Kita Gunakan)
Gratis untuk 12 bulan sejak akun dibuat:
- **EC2**: 750 jam/bulan t2.micro atau t3.micro
- **RDS**: 750 jam/bulan db.t2.micro atau db.t3.micro
- **S3**: 5GB storage
- **Data Transfer**: 15GB/bulan keluar ke internet

⚠️ **PENTING**: Setelah 12 bulan, SEMUA layanan ini akan DITAGIH!

### 3. Trials
Free trial jangka pendek untuk layanan tertentu.

---

## Batasan per Service

### EC2 (Elastic Compute Cloud)

#### ✅ Yang Gratis:
```
Instance Type: t2.micro atau t3.micro
vCPU: 1 core (2 vCPU dengan burstable)
RAM: 1 GB
Jam: 750 jam/bulan (24/7 untuk 1 instance)
OS: Linux atau Windows (pilih salah satu)
```

#### ⚠️ Batasan Kritis:

**1. Instance Type**
```bash
# ✅ GRATIS
t2.micro, t3.micro

# ❌ BERBAYAR (langsung ditagih)
t2.small, t2.medium, t3.small, t3.medium
t2.nano (tidak termasuk free tier)
```

**2. Jumlah Instance**
```
# ✅ GRATIS: 1 instance running 24/7
1 instance × 24 jam × 31 hari = 744 jam ✓

# ⚠️ GRATIS tapi HATI-HATI: 2 instance running 12 jam/hari
2 instance × 12 jam × 31 hari = 744 jam ✓

# ❌ BERBAYAR: 2 instance running 24/7
2 instance × 24 jam × 31 hari = 1488 jam
1488 - 750 = 738 jam DITAGIH (~$7.5/bulan)
```

**3. Storage (EBS Volume)**
```
# ✅ GRATIS
30 GB SSD (gp2 atau gp3)

# ❌ BERBAYAR
- Volume > 30 GB
- Snapshot EBS (ditagih per GB)
- Volume yang tidak digunakan tapi tidak dihapus
```

**4. Elastic IP**
```
# ✅ GRATIS
1 Elastic IP yang ATTACHED ke running instance

# ❌ BERBAYAR
- Elastic IP yang tidak attached ($0.005/jam = $3.6/bulan)
- Lebih dari 1 Elastic IP
- Elastic IP attached ke stopped instance
```

**PERHITUNGAN BIAYA JIKA MELEBIHI:**
```
Instance Hours: $0.0116/jam (t3.micro di ap-southeast-1)
Jika 2 instance 24/7: ~$17/bulan
Jika 1 t3.small 24/7: ~$15/bulan
```

#### 🚨 Kesalahan Umum EC2:

1. **Lupa stop instance yang tidak dipakai**
   ```bash
   # Check all instances
   aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,State.Name,InstanceType]'

   # Stop instance
   aws ec2 stop-instances --instance-ids i-xxxxx
   ```

2. **Membuat instance type yang salah**
   - Saat launch, pastikan pilih **t2.micro** atau **t3.micro**
   - Jangan pilih "Next generation" atau "Recommended" jika bukan t3.micro

3. **EBS volume tidak terhapus saat terminate**
   - Set "Delete on Termination" = YES saat launch
   - Check orphaned volumes secara berkala

4. **Elastic IP tidak di-release**
   ```bash
   # List all Elastic IPs
   aws ec2 describe-addresses

   # Release unused
   aws ec2 release-address --allocation-id eipalloc-xxxxx
   ```

---

### RDS (Relational Database Service)

#### ✅ Yang Gratis:
```
Instance Type: db.t2.micro atau db.t3.micro
vCPU: 1
RAM: 1 GB
Jam: 750 jam/bulan
Storage: 20 GB SSD (gp2)
Backup: 20 GB backup storage
Database: PostgreSQL, MySQL, MariaDB, SQL Server Express
```

#### ⚠️ Batasan Kritis:

**1. Instance Class**
```bash
# ✅ GRATIS
db.t2.micro, db.t3.micro

# ❌ BERBAYAR
db.t2.small, db.t3.small, db.m5.large, etc.
```

**2. Storage**
```
# ✅ GRATIS
20 GB General Purpose (SSD) storage
20 GB backup storage

# ❌ BERBAYAR
- Storage > 20 GB ($0.115/GB/bulan)
- Provisioned IOPS ($0.10/IOPS/bulan)
- Backup > 20 GB ($0.095/GB/bulan)
```

**3. Multi-AZ Deployment**
```
# ✅ GRATIS
Single-AZ deployment

# ❌ BERBAYAR (Double the cost)
Multi-AZ deployment
```

**4. Backup Retention**
```
# ✅ GRATIS (dalam batas 20GB)
0-7 days backup retention

# ❌ BERBAYAR
- Backup > 20 GB total
- Automated backups count toward this limit
```

**PERHITUNGAN BIAYA JIKA MELEBIHI:**
```
RDS Instance: $0.017/jam (db.t3.micro PostgreSQL ap-southeast-1)
Storage: $0.115/GB/bulan
Backup: $0.095/GB/bulan

Contoh:
- 1 db.t3.micro 24/7: ~$12/bulan (setelah free tier)
- Storage 50GB: 30GB × $0.115 = $3.45/bulan
- Backup 30GB: 10GB × $0.095 = $0.95/bulan
Total: ~$16.4/bulan
```

#### 🚨 Kesalahan Umum RDS:

1. **Backup retention terlalu tinggi**
   ```sql
   -- Check backup retention
   SELECT * FROM pg_settings WHERE name = 'backup_retention_period';

   -- Free tier: Set retention 0-7 days
   -- Di console: Modify DB → Backup retention period = 7 days max
   ```

2. **Database tidak di-stop saat tidak dipakai**
   - RDS bisa di-stop max 7 hari
   - Setelah 7 hari, otomatis start lagi
   - Untuk hemat biaya, buat snapshot lalu delete instance

3. **Menggunakan Multi-AZ tanpa sadar**
   - Double instance = double cost
   - Check: RDS Console → Your DB → Configuration → Multi-AZ

4. **Storage auto-scaling enabled**
   ```
   # Disable auto-scaling agar tidak melebihi 20GB
   RDS Console → Modify DB
   → Storage autoscaling: UNCHECK
   → Maximum storage threshold: 20 GB (set minimum)
   ```

---

### Data Transfer

#### ✅ Yang Gratis:
```
Data Transfer OUT: 15 GB/bulan ke internet
Data Transfer IN: Unlimited (gratis)
```

#### ⚠️ Batasan Kritis:

**1. Data Transfer OUT (Internet)**
```
# ✅ GRATIS
15 GB/bulan total dari SEMUA services

# ❌ BERBAYAR
Setelah 15 GB: $0.09 - $0.17 per GB (tergantung region)
```

**2. Antar Region**
```
# ❌ BERBAYAR (tidak ada free tier)
Transfer antar AWS region: $0.02/GB
```

**3. Antar Availability Zone**
```
# ❌ BERBAYAR (tidak ada free tier)
Transfer antar AZ dalam region: $0.01/GB
EC2 ↔ RDS di AZ berbeda: $0.01/GB
```

**PERHITUNGAN:**
```
Contoh aplikasi dengan 1000 visitors/hari:
- Average page size: 2 MB
- 1000 × 2 MB = 2 GB/hari
- 2 GB × 30 hari = 60 GB/bulan

Biaya data transfer:
60 GB - 15 GB (free) = 45 GB × $0.12 = $5.4/bulan
```

#### 🚨 Kesalahan Umum Data Transfer:

1. **EC2 dan RDS di AZ berbeda**
   ```
   # Cek AZ
   EC2: ap-southeast-1a
   RDS: ap-southeast-1b

   # ❌ BERBAYAR: Traffic antar AZ
   # ✅ GRATIS: Letakkan di AZ yang sama
   ```

2. **Large files di static hosting**
   ```
   # Hindari host file besar (video, ISO, backup) di EC2
   # Gunakan S3 untuk file > 10MB
   ```

3. **Uncompressed responses**
   ```nginx
   # Enable Nginx compression
   gzip on;
   gzip_types text/plain text/css application/json application/javascript;
   gzip_min_length 1000;
   ```

---

### S3 (Simple Storage Service)

#### ✅ Yang Gratis:
```
Storage: 5 GB Standard storage
PUT Requests: 2,000 requests
GET Requests: 20,000 requests
Data Transfer OUT: 15 GB (shared dengan EC2)
```

#### ⚠️ Batasan Kritis:

**1. Storage Classes**
```
# ✅ GRATIS
S3 Standard: 5 GB

# ❌ BERBAYAR (tidak ada free tier)
S3 Intelligent-Tiering, S3 Glacier, S3 One Zone-IA
```

**2. Requests**
```
# ✅ GRATIS
PUT/COPY/POST/LIST: 2,000 requests/bulan
GET/SELECT: 20,000 requests/bulan

# ❌ BERBAYAR
PUT: $0.005 per 1000 requests
GET: $0.0004 per 1000 requests
```

**PERHITUNGAN BIAYA:**
```
Storage: $0.023/GB/bulan
PUT: $0.005/1000 requests
GET: $0.0004/1000 requests

Contoh: 10GB storage, 10000 uploads, 100000 downloads
Storage: (10-5) × $0.023 = $0.115
PUT: (10000-2000)/1000 × $0.005 = $0.04
GET: (100000-20000)/1000 × $0.0004 = $0.032
Total: ~$0.19/bulan
```

#### 🚨 Kesalahan Umum S3:

1. **Versioning enabled tanpa lifecycle policy**
   ```
   # Versioning = multiple copies = multiply cost
   # Disable versioning atau set lifecycle policy
   ```

2. **Public bucket dengan hot linking**
   ```
   # Orang lain bisa link ke file Anda
   # Requests & bandwidth charged to YOU
   # Solution: Bucket policy dengan referer check
   ```

3. **Incomplete multipart uploads**
   ```bash
   # Incomplete uploads tetap charged
   # Set lifecycle policy: Abort incomplete after 1 day
   ```

---

### CloudWatch (Monitoring)

#### ✅ Yang Gratis:
```
Metrics: 10 custom metrics
Alarms: 10 alarms
API Requests: 1,000,000/bulan
Logs: 5 GB ingestion, 5 GB archive
Dashboard: 3 dashboards (up to 50 metrics each)
```

#### ⚠️ Batasan Kritis:

**1. Custom Metrics**
```
# ✅ GRATIS
10 custom metrics

# ❌ BERBAYAR
$0.30 per metric/bulan setelah 10 metrics pertama
```

**2. Logs**
```
# ✅ GRATIS
5 GB log ingestion
5 GB log storage

# ❌ BERBAYAR
Ingestion: $0.50/GB
Storage: $0.03/GB/bulan
```

**3. Detailed Monitoring**
```
# ✅ GRATIS
Basic monitoring (5-minute intervals)

# ❌ BERBAYAR
Detailed monitoring (1-minute): $2.10/instance/bulan
```

#### 🚨 Kesalahan Umum CloudWatch:

1. **Detailed monitoring tidak sengaja diaktifkan**
   ```
   # Check di EC2 Console → Monitoring tab
   # Jika "Detailed monitoring: Enabled" → Disable it
   ```

2. **Log retention terlalu lama**
   ```
   # Default: Never expire = charged forever
   # Set retention: 1 day atau 3 days untuk development
   ```

3. **Terlalu banyak custom metrics**
   ```python
   # Hindari metrics per-user atau per-request
   # Aggregate metrics instead
   ```

---

## Monitoring Penggunaan

### 1. AWS Billing Dashboard

**Cara Access:**
```
1. Login AWS Console
2. Klik nama account (kanan atas) → Billing Dashboard
3. Lihat "Month-to-Date Spend"
```

**Key Metrics:**
- **Free Tier Usage**: Lihat berapa banyak sudah digunakan
- **Current Month Charges**: Total tagihan bulan ini
- **Forecasted Charges**: Estimasi akhir bulan

### 2. AWS Cost Explorer

```
Services → Cost Explorer → Cost & Usage Reports

Filter:
- Group by: Service
- Time range: Month-to-date
- Filter: Free Tier eligible services

Cari anomali:
- Tiba-tiba EC2 usage > 750 jam
- RDS usage > 750 jam
- Data transfer > 15 GB
```

### 3. Free Tier Usage Alerts

**Setup:**
```
1. Billing Dashboard → Billing Preferences
2. ✓ Receive Free Tier Usage Alerts
3. Email: your-email@domain.com
4. Save preferences
```

**Alert Triggers:**
- 85% of free tier limit
- When approaching limit
- When exceeding limit

### 4. Cloudwatch Billing Alarms

**Setup Zero-Cost Alert:**
```
1. CloudWatch → Billing → Create alarm
2. Metric: EstimatedCharges
3. Threshold: > $0.01
4. Notification: SNS topic → your email
5. Name: "BillingAlert-ZeroCost"
```

**Setup Budget Limit:**
```
1. AWS Budgets → Create budget
2. Budget type: Cost budget
3. Budget amount: $1 (atau $5 untuk safety margin)
4. Alert threshold: 80%, 100%
5. Email notification
```

---

## Hal yang Harus Dihindari

### ❌ Services yang TIDAK Termasuk Free Tier

1. **Load Balancer (ALB/NLB)**
   ```
   # Biaya: ~$16/bulan + $0.008/LCU
   # Alternative: Gunakan Nginx di EC2
   ```

2. **NAT Gateway**
   ```
   # Biaya: $0.045/jam (~$32/bulan) + data transfer
   # Alternative: Gunakan NAT instance atau public subnet
   ```

3. **Route53 (Hosted Zone)**
   ```
   # Biaya: $0.50/hosted zone/bulan
   # Alternative: Gunakan Cloudflare (free) atau Namecheap DNS
   ```

4. **SES (Email)**
   ```
   # Gratis: 62,000 emails/bulan jika dari EC2
   # Berbayar: $0.10 per 1000 emails setelah limit
   ```

5. **Certificates (ACM)**
   ```
   # SSL Certificate dari ACM: Gratis
   # TAPI butuh Load Balancer atau CloudFront (berbayar)
   # Alternative: Let's Encrypt (gratis)
   ```

6. **VPC Endpoints**
   ```
   # Biaya: $0.01/jam per endpoint (~$7/bulan)
   # Alternative: Gunakan public access dengan security group
   ```

### ❌ Aksi yang Langsung Ditagih

1. **Snapshot EBS yang tidak dihapus**
   ```bash
   # List all snapshots
   aws ec2 describe-snapshots --owner-ids self

   # Delete old snapshots
   aws ec2 delete-snapshot --snapshot-id snap-xxxxx
   ```

2. **AMI (Amazon Machine Image) yang tidak digunakan**
   ```
   # AMI sendiri tidak ditagih
   # TAPI snapshot yang terkait ditagih
   # Deregister AMI + delete snapshot
   ```

3. **Reserved Instances**
   ```
   # Reserved = commitment 1-3 tahun
   # JANGAN beli ini untuk free tier testing
   ```

4. **Data Transfer keluar > 15GB**
   ```
   # Monitor di CloudWatch → Network Out
   # Set alarm jika mendekati 15GB
   ```

5. **Running instance > 750 jam**
   ```
   # 2 instance × 24/7 = melebihi free tier
   # Stop instance yang tidak dipakai
   ```

---

## Tips Hemat Biaya

### 1. Stop vs Terminate

**Stop Instance (Good for Development):**
```bash
# ✅ EBS storage tetap (masih gratis jika < 30GB)
# ✅ Elastic IP tetap (gratis jika attached)
# ✅ Data tidak hilang
# ❌ EBS storage ditagih jika > 30GB
# ❌ Elastic IP ditagih $0.005/jam jika stopped

# Stop instance
aws ec2 stop-instances --instance-ids i-xxxxx

# Start lagi kapan saja
aws ec2 start-instances --instance-ids i-xxxxx
```

**Terminate Instance (Good for Long Break):**
```bash
# ✅ Tidak ada biaya sama sekali
# ❌ Data hilang (kecuali EBS "Delete on Termination" = NO)
# ❌ Elastic IP harus di-release manual

# Terminate
aws ec2 terminate-instances --instance-ids i-xxxxx

# Release Elastic IP
aws ec2 release-address --allocation-id eipalloc-xxxxx
```

**Strategi:**
```
Development:
- Weekdays: Running 9AM-6PM (9 jam × 5 hari = 45 jam/minggu)
- Weekend: Stopped
- Total: ~180 jam/bulan (masih dalam 750 jam)

Production Demo:
- Running 24/7 (744 jam/bulan)
- Masih dalam free tier
```

### 2. RDS Snapshot Strategy

```bash
# Jika tidak pakai database > 7 hari:

# 1. Create snapshot
aws rds create-db-snapshot \
  --db-instance-identifier thesis-db \
  --db-snapshot-identifier thesis-backup-20250125

# 2. Delete RDS instance
aws rds delete-db-instance \
  --db-instance-identifier thesis-db \
  --skip-final-snapshot

# 3. Restore kapan saja
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier thesis-db \
  --db-snapshot-identifier thesis-backup-20250125
```

**Biaya:**
```
RDS Running: $0.017/jam × 24 × 30 = ~$12/bulan
RDS Snapshot: $0.095/GB/bulan
Database 5GB: $0.095 × 5 = $0.475/bulan

Saving: $12 - $0.48 = $11.52/bulan
```

### 3. Compress Data Transfer

```nginx
# Nginx configuration
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types
  text/plain
  text/css
  text/javascript
  application/javascript
  application/json
  application/xml;

# Reduce transfer by 70-80%
# 10GB → 2-3GB
```

```javascript
// Express compression
import compression from 'compression';
app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    return compression.filter(req, res);
  }
}));
```

### 4. Optimize Images

```bash
# Install on EC2
sudo apt install imagemagick

# Compress uploads
convert input.jpg -quality 85 -resize 1920x1080\> output.jpg

# WebP format (better compression)
convert input.jpg -quality 80 output.webp
```

### 5. Use CDN for Static Files

```
# Instead of serving from EC2:
EC2 → User (bandwidth charged)

# Use CloudFlare (free):
EC2 → CloudFlare (cache) → User
EC2 bandwidth: minimal
CloudFlare bandwidth: free
```

### 6. Database Optimization

```sql
-- Reduce database size
VACUUM FULL;
REINDEX DATABASE thesis_repo_prod;

-- Archive old data
CREATE TABLE thesis_archive AS
SELECT * FROM theses WHERE created_at < NOW() - INTERVAL '1 year';

DELETE FROM theses WHERE created_at < NOW() - INTERVAL '1 year';

-- Backup size reduced = backup storage cost reduced
```

### 7. Log Rotation

```bash
# PM2 log rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 3
pm2 set pm2-logrotate:compress true

# Nginx log rotation
sudo logrotate -f /etc/logrotate.d/nginx

# Clear old CloudWatch logs
aws logs delete-log-group --log-group-name /aws/ec2/your-app
```

---

## Billing Alerts

### Setup Multi-Tier Alerts

```
Alert 1: $0.01 (Any charge detected)
→ Warning: Something is not free tier

Alert 2: $1 (Safety threshold)
→ Action: Check what's consuming

Alert 3: $5 (Danger zone)
→ Action: Stop services immediately

Alert 4: $10 (Budget limit)
→ Emergency: Terminate everything
```

### Create Budget with Actions

```
1. AWS Budgets → Create budget
2. Budget type: Cost budget
3. Name: "FreeT ierMonitor"
4. Amount: $1
5. Alert threshold:
   - 80% ($0.80): Email alert
   - 100% ($1.00): Email + SMS
   - 120% ($1.20): Auto-action (stop EC2)
```

### Budget Actions (Auto-Stop)

```
AWS Budgets → Budget Actions → Create action
Action type: Stop EC2 instances
Trigger: When budget exceeds $5
Instances: Select your instances
IAM role: Create new role

# This will auto-stop instances if bill > $5
```

---

## Tanda-tanda Melebihi Quota

### Check Daily

```bash
# EC2 running time
aws ec2 describe-instances \
  --query 'Reservations[].Instances[].[InstanceId,LaunchTime,State.Name]' \
  --output table

# Calculate hours (manual)
# If 2 instances, > 12 hours/day = approaching limit

# RDS running time
aws rds describe-db-instances \
  --query 'DBInstances[].[DBInstanceIdentifier,InstanceCreateTime]'

# Data transfer
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 \
  --metric-name NetworkOut \
  --dimensions Name=InstanceId,Value=i-xxxxx \
  --start-time 2025-01-01T00:00:00Z \
  --end-time 2025-01-31T23:59:59Z \
  --period 2592000 \
  --statistics Sum
```

### Red Flags

1. **"Free tier usage: 95%"** di Billing Dashboard
   → Stop extra instances immediately

2. **Email: "Approaching free tier limit"**
   → Check which service & reduce usage

3. **Billing Dashboard shows $0.50**
   → Something is being charged, investigate

4. **CloudWatch shows > 700 instance hours**
   → Approaching 750 limit, plan stop schedule

5. **Data transfer > 14 GB**
   → Approaching 15GB limit, enable compression

---

## Skenario Biaya Tak Terduga

### Scenario 1: Lupa Matikan Instance

```
Situation:
- Created t3.micro for testing
- Forgot to stop for 1 week
- Still within 750 hours

Impact: $0 (still free)

But if 2 instances:
2 × 24 × 7 = 336 hours total
Still OK, but approaching limit
```

### Scenario 2: Accidental t3.small Launch

```
Situation:
- Accidentally launched t3.small instead of t3.micro
- Ran for 2 days

Calculation:
48 hours × $0.0209/hour = $1.00

Prevention:
- Always check instance type before launch
- Set budget alert at $0.01
```

### Scenario 3: Elastic IP Not Released

```
Situation:
- Terminated EC2 but forgot to release Elastic IP
- Charged for 30 days

Calculation:
30 days × 24 hours × $0.005 = $3.60

Prevention:
aws ec2 describe-addresses --query 'Addresses[?InstanceId==``]'
# List unattached IPs, delete them
```

### Scenario 4: RDS Backup Explosion

```
Situation:
- Backup retention: 7 days
- Database: 5GB
- Automated backups: 5GB × 7 = 35GB

Calculation:
(35 - 20) × $0.095 = $1.425/month

Prevention:
- Set retention to 1 day for development
- Delete old manual snapshots
```

### Scenario 5: Data Transfer Spike

```
Situation:
- App featured on social media
- 10,000 visitors in 1 day
- 10,000 × 3MB page = 30GB transfer

Calculation:
(30 - 15) × $0.12 = $1.80 unexpected charge

Prevention:
- Enable CloudFlare in front
- Enable compression
- Set CloudWatch alarm at 14GB
```

---

## Checklist Keamanan Finansial

### ✅ Daily Checks (5 menit)
```bash
# Check billing
- [ ] Login AWS → Billing Dashboard
- [ ] Check "Month-to-Date Spend": Should be $0.00
- [ ] Check "Free Tier" tab: Usage should be < 80%

# Check instances
aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,State.Name,InstanceType]'
- [ ] Only t3.micro or t2.micro running
- [ ] No more than 1 instance (or stop extra)

# Check RDS
aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,DBInstanceClass,DBInstanceStatus]'
- [ ] Only db.t3.micro or db.t2.micro
- [ ] Not multi-AZ
```

### ✅ Weekly Checks (15 menit)
```bash
# Data transfer
- [ ] CloudWatch → EC2 → NetworkOut metric
- [ ] Should be < 12GB (leave buffer)
- [ ] If > 12GB, investigate what's consuming

# EBS volumes
aws ec2 describe-volumes --query 'Volumes[].[VolumeId,Size,State,Attachments[0].InstanceId]'
- [ ] No "available" (unattached) volumes
- [ ] Total size < 30GB
- [ ] Delete unused volumes

# Snapshots
aws ec2 describe-snapshots --owner-ids self --query 'Snapshots[].[SnapshotId,StartTime,VolumeSize]'
- [ ] No old snapshots (> 1 month)
- [ ] Total size < 20GB
- [ ] Delete if not needed

# Elastic IPs
aws ec2 describe-addresses --query 'Addresses[].[PublicIp,InstanceId,AllocationId]'
- [ ] All IPs attached to running instances
- [ ] Or release unattached IPs
```

### ✅ Monthly Checks (30 menit)
```bash
# Billing review
- [ ] Review entire month charges
- [ ] Identify any non-zero charges
- [ ] Investigate and fix

# Service inventory
- [ ] List all running services
- [ ] Verify each is necessary
- [ ] Delete/stop unused services

# Free tier expiration
- [ ] Check account age (AWS Console → My Account)
- [ ] If approaching 12 months, plan migration
- [ ] Or budget for post-free-tier costs

# Cleanup
- [ ] Delete old CloudWatch logs
- [ ] Delete old database backups
- [ ] Clean up S3 buckets
- [ ] Remove unused security groups
- [ ] Remove unused key pairs
```

### ✅ Before 12-Month Expiration
```
3 Months Before:
- [ ] Calculate post-free-tier costs
- [ ] Decide: continue, migrate, or shut down
- [ ] If continue: budget $15-30/month
- [ ] If migrate: research alternatives (DigitalOcean, Linode)

1 Month Before:
- [ ] Create final backup of everything
- [ ] Document current setup
- [ ] Prepare migration plan
- [ ] Set up new environment (if migrating)

1 Week Before:
- [ ] Test new environment (if migrating)
- [ ] Update DNS (if migrating)
- [ ] Notify users of potential downtime

On Expiration:
- [ ] Monitor billing closely
- [ ] First charge will appear
- [ ] Verify charges match expectations
```

---

## Estimasi Biaya Post-Free-Tier

Setelah 12 bulan free tier berakhir:

### Minimum Configuration (1 EC2 + 1 RDS)
```
EC2 t3.micro (ap-southeast-1):
- Instance: $0.0116/hour × 730 hours = $8.47/month
- EBS 30GB: $3.50/month
- Elastic IP: $0 (if attached)
Subtotal EC2: $11.97/month

RDS db.t3.micro PostgreSQL:
- Instance: $0.017/hour × 730 hours = $12.41/month
- Storage 20GB: $2.30/month
- Backup 20GB: $1.90/month
Subtotal RDS: $16.61/month

Data Transfer: $1-5/month (tergantung traffic)
CloudWatch: $0-1/month

TOTAL: ~$30-35/month
```

### Optimization untuk Hemat
```
Option 1: Lightsail (AWS Simplified)
- $5/month: 1GB RAM, 1 vCPU, 40GB SSD, 2TB transfer
- $10/month: 2GB RAM, 1 vCPU, 60GB SSD, 3TB transfer
- Include database MySQL/PostgreSQL

Option 2: Consolidate Database ke EC2
- Run PostgreSQL di EC2 (not recommended for production)
- Save RDS cost (~$17/month)
- Total: ~$12-15/month

Option 3: Alternative Providers
- DigitalOcean: $6/month (1GB, 1 vCPU, 25GB SSD, 1TB transfer)
- Linode: $5/month (1GB, 1 vCPU, 25GB SSD, 1TB transfer)
- Vultr: $6/month (1GB, 1 vCPU, 25GB SSD, 1TB transfer)
```

---

## Emergency: Jika Sudah Kena Charge

### Step 1: Immediate Actions
```bash
# Stop all instances
aws ec2 stop-instances --instance-ids $(aws ec2 describe-instances --query 'Reservations[].Instances[?State.Name==`running`].InstanceId' --output text)

# Stop RDS
aws rds stop-db-instance --db-instance-identifier your-db

# Check current charges
aws ce get-cost-and-usage \
  --time-period Start=2025-01-01,End=2025-01-31 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=SERVICE
```

### Step 2: Identify Culprit
```
Check in Billing Dashboard:
1. Cost Explorer → Last 7 days
2. Group by: Service
3. Sort by: Cost (descending)

Common culprits:
- EC2 (wrong instance type)
- RDS (storage > 20GB)
- Data Transfer (> 15GB)
- EBS snapshots
```

### Step 3: Cleanup
```bash
# Delete snapshots
aws ec2 describe-snapshots --owner-ids self
aws ec2 delete-snapshot --snapshot-id snap-xxxxx

# Delete unattached volumes
aws ec2 describe-volumes --filters Name=status,Values=available
aws ec2 delete-volume --volume-id vol-xxxxx

# Release unattached Elastic IPs
aws ec2 describe-addresses --query 'Addresses[?InstanceId==``]'
aws ec2 release-address --allocation-id eipalloc-xxxxx

# Delete old RDS snapshots
aws rds describe-db-snapshots --query 'DBSnapshots[].DBSnapshotIdentifier'
aws rds delete-db-snapshot --db-snapshot-identifier snapshot-name
```

### Step 4: Contact AWS Support
```
If charge < $20 dan first time:
1. AWS Console → Support → Create Case
2. Case type: Account and Billing Support
3. Category: Billing
4. Subject: "Unexpected charges on free tier account"
5. Description:
   "I'm using free tier and got unexpected charges.
    I believe I'm within free tier limits.
    Can you review and possibly waive the charges?"

AWS often waives first-time small charges sebagai courtesy.
```

---

## Resources & Tools

### Official AWS Tools
- [AWS Free Tier](https://aws.amazon.com/free/)
- [AWS Calculator](https://calculator.aws/)
- [AWS Trusted Advisor](https://console.aws.amazon.com/trustedadvisor/)
- [AWS Cost Explorer](https://console.aws.amazon.com/cost-management/home)

### Third-Party Tools
- [CloudHealth](https://www.cloudhealthtech.com/) - Cost optimization
- [CloudCheckr](https://cloudcheckr.com/) - Comprehensive monitoring
- [Holori](https://www.holori.com/) - Cost comparison

### Community Resources
- [r/aws](https://reddit.com/r/aws) - Reddit community
- [AWS Community Forums](https://forums.aws.amazon.com/)
- [ServerFault](https://serverfault.com/questions/tagged/amazon-web-services) - Q&A

---

## Summary - Golden Rules

### ✅ DO:
1. **Monitor daily** - 5 menit/hari check billing
2. **Set alerts** - Budget alert at $0.01
3. **Use t3.micro/t2.micro only** - Never larger
4. **Single-AZ deployment** - Multi-AZ = double cost
5. **Stop when not using** - Development instances
6. **Release unused Elastic IPs** - Charged if unattached
7. **Delete old snapshots** - EBS & RDS
8. **Enable compression** - Save data transfer
9. **Keep storage < 30GB** - EC2 + RDS combined
10. **Plan for post-free-tier** - 12 months goes fast

### ❌ DON'T:
1. **Don't run 2+ instances 24/7** - Exceeds 750 hours
2. **Don't use t3.small or larger** - Not free tier
3. **Don't enable Multi-AZ** - Double instance cost
4. **Don't forget to release Elastic IP** - $3.6/month waste
5. **Don't keep detailed monitoring** - $2.10/instance/month
6. **Don't use NAT Gateway** - $32/month
7. **Don't use Load Balancer** - $16/month
8. **Don't let backups grow > 20GB** - Storage charges
9. **Don't ignore alerts** - Small charge → big bill
10. **Don't panic** - Free tier is generous if used correctly

---

**Last Updated:** 2025-11-25
**Applies To:** AWS Free Tier (12-month new account offer)
**Region:** ap-southeast-1 (Singapore)

> 💡 **Pro Tip**: Set calendar reminder 10 months setelah create akun AWS untuk prepare post-free-tier strategy. Jangan tunggu sampai tiba-tiba kena charge!
