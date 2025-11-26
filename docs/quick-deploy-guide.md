# Quick Deploy Guide - Password Change Feature

## 🚀 Quick Steps (5 Menit)

### 1. Connect PuTTY ke AWS
```
Host: <your-ec2-ip>
Port: 22
Auth: Load .ppk key file
Login as: ubuntu
```

### 2. Pull Update
```bash
cd ~/thesis-repo
git pull origin main
```

### 3. Restart App
```bash
pm2 restart thesis-repo
pm2 status
```

### 4. Verify
- Browser: `http://your-ip:3000`
- Login → Klik user dropdown (kanan atas)
- **Harus ada menu "Change Password"**
- Test change password

## ✅ Expected Output

### Git Pull:
```
Updating e68352f..9193d20
Fast-forward
 src/controllers/passwordController.js | 156 +++++++
 src/routes/admin.js                   |   7 +
 views/admin/password/change.ejs       | 341 +++++++
 views/partials/admin-topbar.ejs       |  13 +-
 4 files changed, 512 insertions(+), 5 deletions(-)
```

### PM2 Status:
```
┌────┬────────────────┬──────┬───────────┐
│ id │ name           │ ↺    │ status    │
├────┼────────────────┼──────┼───────────┤
│ 0  │ thesis-repo    │ 15   │ online    │
└────┴────────────────┴──────┴───────────┘
```

## 🔧 Troubleshooting

**Git pull conflict:**
```bash
git stash
git pull origin main
```

**PM2 not found:**
```bash
npm install -g pm2
```

**Port already used:**
```bash
pm2 restart all
```

**App not accessible:**
- Cek AWS Security Group → Port 3000 open
- `pm2 logs thesis-repo`

## 📞 Emergency Rollback
```bash
git reset --hard e68352f
pm2 restart thesis-repo
```

## 🎯 Test Checklist
- [ ] Menu "Change Password" muncul
- [ ] Form bisa diakses
- [ ] Validasi password strength works
- [ ] Change password success
- [ ] Login dengan password baru berhasil

---
Commit: 9193d20 | Feature: Self-service Password Change
