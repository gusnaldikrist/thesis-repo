# Deploy Password Change Feature ke AWS menggunakan PuTTY

## Prerequisites
- PuTTY sudah terinstall
- SSH key (.ppk file) untuk akses EC2
- IP/hostname instance AWS EC2
- Username SSH (biasanya `ubuntu` atau `ec2-user`)

## Langkah 1: Koneksi ke AWS EC2 via PuTTY

### A. Buka PuTTY
1. Buka aplikasi PuTTY
2. Di field **Host Name (or IP address)**, masukkan IP publik EC2 Anda
   - Contoh: `ec2-xx-xxx-xxx-xx.compute.amazonaws.com` atau `xx.xxx.xxx.xx`
3. Port: `22`
4. Connection type: `SSH`

### B. Load SSH Key
1. Di sidebar kiri, navigasi ke: **Connection → SSH → Auth → Credentials**
2. Di bagian **Private key file for authentication**, klik **Browse**
3. Pilih file `.ppk` key Anda (misal: `thesis-repo-key.ppk`)

### C. (Optional) Save Session
1. Kembali ke **Session** di sidebar
2. Di **Saved Sessions**, ketik nama (misal: `ThesisRepo-AWS`)
3. Klik **Save**
4. Next time tinggal double-click session name untuk connect

### D. Connect
1. Klik **Open**
2. Jika muncul security alert pertama kali, klik **Accept**
3. Login as: `ubuntu` (atau username yang sesuai)

## Langkah 2: Backup Konfigurasi Saat Ini (Opsional tapi Disarankan)

```bash
# Backup .env file
cp ~/thesis-repo/.env ~/thesis-repo/.env.backup-$(date +%Y%m%d-%H%M%S)

# Backup database (jika perlu)
cd ~/thesis-repo
npm run backup:create
```

## Langkah 3: Pull Update dari GitHub

```bash
# Masuk ke direktori aplikasi
cd ~/thesis-repo

# Cek status git
git status

# Jika ada perubahan lokal, stash dulu
git stash

# Pull latest changes
git pull origin main

# Restore stash jika ada (opsional)
# git stash pop
```

**Output yang diharapkan:**
```
remote: Enumerating objects: 12, done.
remote: Counting objects: 100% (12/12), done.
remote: Compressing objects: 100% (8/8), done.
remote: Total 8 (delta 5), reused 0 (delta 0), pack-reused 0
Unpacking objects: 100% (8/8), done.
From https://github.com/your-username/thesis-repo
   e68352f..9193d20  main       -> origin/main
Updating e68352f..9193d20
Fast-forward
 src/controllers/passwordController.js | 156 ++++++++++++++++++++
 src/routes/admin.js                   |   7 +
 views/admin/password/change.ejs       | 341 +++++++++++++++++++++++++++++++++++++
 views/partials/admin-topbar.ejs       |  13 +-
 4 files changed, 512 insertions(+), 5 deletions(-)
 create mode 100644 src/controllers/passwordController.js
 create mode 100644 views/admin/password/change.ejs
```

## Langkah 4: Install Dependencies (Jika Ada Yang Baru)

```bash
# Install/update npm packages
npm install

# Regenerate Prisma client (tidak wajib untuk update ini, tapi good practice)
npx prisma generate
```

## Langkah 5: Restart Aplikasi

### Jika menggunakan PM2 (Recommended):

```bash
# Restart aplikasi
pm2 restart thesis-repo

# Atau restart all
pm2 restart all

# Cek status
pm2 status

# Lihat logs (opsional)
pm2 logs thesis-repo --lines 50
```

**Output yang diharapkan:**
```
[PM2] Applying action restartProcessId on app [thesis-repo](ids: [ 0 ])
[PM2] [thesis-repo](0) ✓
┌────┬────────────────┬─────────────┬─────────┬─────────┬──────────┬────────┬──────┬───────────┬──────────┬──────────┬──────────┬──────────┐
│ id │ name           │ namespace   │ version │ mode    │ pid      │ uptime │ ↺    │ status    │ cpu      │ mem      │ user     │ watching │
├────┼────────────────┼─────────────┼─────────┼─────────┼──────────┼────────┼──────┼───────────┼──────────┼──────────┼──────────┼──────────┤
│ 0  │ thesis-repo    │ default     │ 1.0.0   │ fork    │ 12345    │ 0s     │ 15   │ online    │ 0%       │ 50.0mb   │ ubuntu   │ disabled │
└────┴────────────────┴─────────────┴─────────┴─────────┴──────────┴────────┴──────┴───────────┴──────────┴──────────┴──────────┴──────────┘
```

### Jika TIDAK menggunakan PM2 (manual):

```bash
# Cari process yang running
ps aux | grep node

# Kill process lama (ganti <PID> dengan process ID yang ditemukan)
kill <PID>

# Atau kill semua node process (hati-hati!)
pkill node

# Start ulang aplikasi di background
nohup npm start > ~/thesis-repo/logs/app.log 2>&1 &

# Cek apakah sudah running
ps aux | grep node
```

## Langkah 6: Verifikasi Deployment

### A. Cek Logs
```bash
# Jika pakai PM2
pm2 logs thesis-repo --lines 100

# Jika manual
tail -f ~/thesis-repo/logs/app.log
```

**Cari log seperti ini:**
```
[info] 🚀 SUAKA server running on http://0.0.0.0:3000
[info] ✅ Backup directories initialized
```

### B. Test dari Browser
1. Buka browser
2. Akses: `http://your-ec2-ip:3000` atau domain Anda
3. Login sebagai Super Admin atau Admin
4. Klik dropdown user di kanan atas
5. **Harus ada menu baru: "Change Password"**
6. Klik "Change Password"
7. Test form:
   - Masukkan current password
   - Masukkan new password (min 8 char, uppercase, lowercase, number)
   - Confirm password
   - Klik "Change Password"

### C. Test Fungsionalitas
**Test Case 1: Password strength validation**
- Coba password < 8 karakter → harus error
- Coba password tanpa uppercase → harus error
- Coba password tanpa lowercase → harus error
- Coba password tanpa angka → harus error

**Test Case 2: Current password verification**
- Masukkan current password yang salah → harus error "Current password is incorrect"

**Test Case 3: Password confirmation**
- New password ≠ confirm password → harus error "Passwords do not match"

**Test Case 4: Prevent password reuse**
- New password sama dengan current → harus error "New password must be different from current password"

**Test Case 5: Success case**
- Current password benar
- New password valid (8+ chars, uppercase, lowercase, number)
- Passwords match
- New password berbeda dari current
- → Harus redirect ke dashboard dengan message "Password changed successfully!"

**Test Case 6: Logout and login with new password**
- Logout dari sistem
- Login kembali dengan password LAMA → harus GAGAL
- Login dengan password BARU → harus BERHASIL

## Langkah 7: Monitor Aplikasi

```bash
# Monitor logs secara real-time
pm2 logs thesis-repo

# Cek memory dan CPU usage
pm2 monit

# Atau gunakan htop
htop
```

## Troubleshooting

### Problem 1: Git pull gagal karena local changes
```bash
# Stash changes dulu
git stash

# Pull
git pull origin main

# Jika perlu apply stash kembali
git stash list
git stash pop
```

### Problem 2: PM2 tidak ditemukan
```bash
# Install PM2 globally
npm install -g pm2

# Atau gunakan npx
npx pm2 restart thesis-repo
```

### Problem 3: Port 3000 sudah digunakan
```bash
# Cari process yang pakai port 3000
sudo lsof -i :3000

# Kill process tersebut
sudo kill -9 <PID>

# Atau gunakan fuser
sudo fuser -k 3000/tcp
```

### Problem 4: Permission denied saat git pull
```bash
# Cek ownership
ls -la ~/thesis-repo

# Fix ownership jika perlu (ganti ubuntu dengan username Anda)
sudo chown -R ubuntu:ubuntu ~/thesis-repo

# Fix permissions
chmod -R 755 ~/thesis-repo
```

### Problem 5: npm install error
```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules
rm -rf node_modules package-lock.json

# Install fresh
npm install
```

### Problem 6: Aplikasi tidak bisa diakses dari browser
```bash
# Cek apakah aplikasi running
pm2 status

# Cek port listening
sudo netstat -tlnp | grep 3000

# Cek AWS Security Group
# - Pastikan port 3000 (atau port yang Anda gunakan) dibuka di Inbound Rules
# - Source: 0.0.0.0/0 untuk allow dari mana saja
# - Atau specific IP Anda untuk keamanan lebih
```

### Problem 7: 500 Error setelah update
```bash
# Lihat error logs
pm2 logs thesis-repo --err

# Atau manual logs
tail -f ~/thesis-repo/logs/app.log

# Cek apakah ada missing dependencies
npm list

# Cek environment variables
cat .env
```

## Rollback (Jika Ada Masalah)

```bash
# Rollback git ke commit sebelumnya
git log --oneline  # Lihat commit history
git reset --hard e68352f  # Ganti dengan commit hash sebelumnya

# Restore .env backup jika ada
cp .env.backup-YYYYMMDD-HHMMSS .env

# Restart
pm2 restart thesis-repo
```

## Post-Deployment Checklist

- [ ] Git pull berhasil tanpa conflict
- [ ] npm install selesai tanpa error
- [ ] PM2 restart berhasil, status "online"
- [ ] Aplikasi bisa diakses dari browser
- [ ] Menu "Change Password" muncul di user dropdown
- [ ] Form change password bisa diakses
- [ ] Validasi password strength berfungsi
- [ ] Change password berhasil dengan password valid
- [ ] Login dengan password baru berhasil
- [ ] Logs tidak menunjukkan error

## Security Notes

1. **Ubah password default Super Admin** segera setelah deployment!
   ```bash
   # Login sebagai superadmin dengan password default
   # Lalu gunakan fitur Change Password untuk set password yang kuat
   ```

2. **Rekomendasi password untuk production:**
   - Minimal 12 karakter (bukan 8)
   - Kombinasi uppercase, lowercase, angka, dan simbol
   - Tidak menggunakan kata dictionary
   - Tidak menggunakan informasi personal
   - Unique untuk sistem ini (tidak reuse password lain)

3. **Audit logs:**
   ```bash
   # Cek security logs untuk password changes
   pm2 logs thesis-repo | grep "Password changed"
   ```

## Kontak Support

Jika mengalami masalah:
1. Screenshot error message
2. Copy logs: `pm2 logs thesis-repo --lines 100 > error-logs.txt`
3. Note langkah yang sudah dilakukan
4. Hubungi tim development

---

**Deploy Date:** $(date)
**Version:** 1.0.0
**Feature:** Self-service Password Change
**Commit:** 9193d20
