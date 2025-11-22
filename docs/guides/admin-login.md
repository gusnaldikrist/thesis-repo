# Panduan Login Admin

## Deskripsi
Panduan untuk login ke sistem sebagai administrator.

---

## Prasyarat
- Memiliki akun admin yang sudah terdaftar
- Username dan password yang valid
- Browser modern (Chrome, Firefox, Safari, Edge)

---

## Langkah-langkah Login

### 1. Akses Halaman Login

**URL:** `http://your-domain.com/auth/login`

**Cara Akses:**
- Kunjungi homepage
- Klik tombol **"Login"** di header atau footer
- Atau langsung akses URL login

### 2. Masukkan Kredensial

**Form Login:**
```
┌─────────────────────────────────────┐
│  Login                              │
├─────────────────────────────────────┤
│  Username: [________________]       │
│  Password: [________________] [👁]   │
│                                     │
│  [ ] Remember Me                    │
│                                     │
│  [        Login        ]            │
└─────────────────────────────────────┘
```

**Input:**
1. **Username:** Masukkan username admin Anda
2. **Password:** Masukkan password (gunakan tombol 👁 untuk show/hide)
3. **Remember Me:** (Optional) Centang untuk session lebih lama

### 3. Submit Login

**Klik tombol "Login"**

**Validasi yang Terjadi:**
- Username tidak boleh kosong
- Password tidak boleh kosong
- CSRF token validation
- Rate limiting check (max 5 attempts per 15 menit)

### 4. Redirect ke Dashboard

**Jika berhasil:**
- Flash message: "Login successful! Welcome back, [username]"
- Redirect ke: `/admin/dashboard`
- Session cookie dibuat dengan httpOnly flag

**Jika gagal:**
- Flash message error ditampilkan
- Redirect kembali ke form login
- Failed login attempt counter bertambah

---

## Sistem Keamanan

### Login Attempt Limiting

**Aturan:**
- Maksimal **5 percobaan login gagal**
- Periode lockout: **15 menit**
- Counter reset setelah login berhasil

**Jika terkena lockout:**
```
❌ Account temporarily locked

Your account has been temporarily locked due to too many
failed login attempts. Please try again in 15 minutes.
```

**Cara unlock:**
- Tunggu 15 menit sejak percobaan gagal terakhir
- Atau hubungi super admin untuk manual unlock

### Password Requirements

**Saat membuat/reset password:**
- Minimum **12 karakter**
- Harus mengandung:
  - Huruf besar (A-Z)
  - Huruf kecil (a-z)
  - Angka (0-9)
  - Karakter spesial (!@#$%^&*)
- Tidak boleh menggunakan password lemah (blacklist)

### Session Management

**Session Duration:**
- Default: **24 jam** (86400000 ms)
- Dengan "Remember Me": **7 hari**

**Session Security:**
- HttpOnly cookie (tidak bisa diakses JavaScript)
- SameSite: 'strict' (CSRF protection)
- Secure flag in production (HTTPS only)
- Session stored in Redis/database (production)

---

## Troubleshooting

### Problem: "Invalid username or password"

**Kemungkinan Penyebab:**
1. Username salah
2. Password salah
3. Account belum dibuat
4. Typo saat input

**Solusi:**
- Cek caps lock
- Pastikan username benar (case-sensitive)
- Pastikan password benar
- Hubungi super admin jika lupa

### Problem: "Account temporarily locked"

**Penyebab:**
- Terlalu banyak percobaan login gagal (5x)

**Solusi:**
- Tunggu 15 menit
- Atau hubungi super admin untuk unlock:
  ```sql
  -- Super admin dapat reset manual di database:
  UPDATE "User"
  SET "failedLoginAttempts" = 0, "lockoutUntil" = NULL
  WHERE username = 'username-yang-terkunci';
  ```

### Problem: "CSRF token mismatch"

**Penyebab:**
- Session expired
- Cookie disabled
- Browser issue

**Solusi:**
- Refresh halaman login (Ctrl+F5)
- Clear browser cache
- Enable cookies
- Coba browser lain

### Problem: Session expired tiba-tiba

**Penyebab:**
- Server restart (jika pakai in-memory session)
- Session timeout (24 jam)
- Manual logout dari device lain

**Solusi:**
- Login ulang
- Gunakan "Remember Me" untuk session lebih panjang

---

## Best Practices

### Keamanan

1. **Jangan share credentials**
   - Setiap admin punya akun sendiri
   - Tidak boleh berbagi password

2. **Gunakan password yang kuat**
   - Minimal 12 karakter
   - Kombinasi huruf, angka, simbol
   - Tidak menggunakan kata yang mudah ditebak

3. **Logout setelah selesai**
   - Klik "Logout" di menu admin
   - Jangan hanya close browser

4. **Jangan login di komputer publik**
   - Atau pastikan logout dan clear cache

### Monitoring

**Admin dapat memantau:**
- Failed login attempts di log files
- Last login time di user profile
- Active sessions

---

## Reset Password

**Jika lupa password:**

### Via Super Admin (Recommended)

1. Hubungi super admin
2. Super admin akses menu **Admin > Users**
3. Klik **"Reset Password"** pada user yang lupa
4. Password baru di-generate dan diberikan ke user
5. User login dengan password baru
6. User diminta change password

### Via Database (Emergency)

```bash
# Generate bcrypt hash untuk password baru
node -e "console.log(require('bcrypt').hashSync('NewPassword123!', 10))"

# Update database
psql -d thesis_db -c "UPDATE \"User\" SET password = '$2b$10$...' WHERE username = 'admin123';"
```

**⚠️ Hanya untuk emergency!** Gunakan fitur reset password di admin panel.

---

## Logout

### Cara Logout

**Dari Admin Panel:**
1. Klik icon user di top-right corner
2. Klik **"Logout"**
3. Session destroyed
4. Redirect ke homepage

**URL Direct:**
- `POST /auth/logout` (dengan CSRF token)

**Yang terjadi saat logout:**
- Session destroyed dari store
- Session cookie dihapus
- Flash message: "You have been logged out successfully"
- Redirect ke `/auth/login`

### Auto Logout

**Kondisi yang trigger auto logout:**
- Session expired (24 jam)
- Server restart (jika in-memory session)
- Manual session clear oleh admin

---

## Technical Details

### Authentication Flow

```
┌─────────────┐
│ User Access │
│ Login Page  │
└──────┬──────┘
       │
       ▼
┌─────────────────────────┐
│ Submit Credentials      │
│ (username + password)   │
└──────┬──────────────────┘
       │
       ▼
┌──────────────────────────────┐
│ Middleware Validations       │
│ • CSRF token check           │
│ • Rate limit check           │
│ • Input sanitization         │
└──────┬───────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ Check Account Lockout       │
│ (lockoutUntil > now?)       │
└──────┬──────────────────────┘
       │
       ▼ No lockout
┌─────────────────────────────┐
│ Passport.js Authentication  │
│ • Find user by username     │
│ • Compare password (bcrypt) │
└──────┬──────────────────────┘
       │
   ┌───┴────┐
   │        │
   ▼        ▼
Success   Failed
   │        │
   │        ▼
   │   ┌──────────────────────┐
   │   │ Increment Failed     │
   │   │ Login Counter        │
   │   │ • If >= 5: Set       │
   │   │   lockoutUntil       │
   │   └──────┬───────────────┘
   │          │
   │          ▼
   │   ┌──────────────────────┐
   │   │ Return Error         │
   │   │ Message              │
   │   └──────────────────────┘
   │
   ▼
┌─────────────────────────────┐
│ Create Session              │
│ • Reset failed attempts     │
│ • Set session cookie        │
│ • Log successful login      │
└──────┬──────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ Redirect to Dashboard       │
└─────────────────────────────┘
```

### Database Schema

```sql
-- User table structure
CREATE TABLE "User" (
  id UUID PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,  -- bcrypt hashed
  role UserRole NOT NULL,  -- ADMIN or SUPER_ADMIN
  "failedLoginAttempts" INTEGER DEFAULT 0,
  "lockoutUntil" TIMESTAMP,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);
```

### Session Storage

**Development:**
- In-memory session store
- Sessions lost on server restart

**Production (Recommended):**
- Redis-backed session store
- Persistent across restarts
- Distributed session support

**Configuration:**
```javascript
// In src/config/session.js
{
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 86400000,  // 24 hours
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production'
  },
  store: RedisStore  // Production only
}
```

---

## Related Documentation

- [Create New Admin User](./admin-user-create.md)
- [Reset Admin Password](./admin-password-reset.md)
- [Admin Dashboard Overview](./admin-dashboard.md)
- [Security Best Practices](../SECURITY_FIXES_IMPLEMENTATION.md)

---

**Last Updated:** November 2025
**Applies to Version:** 1.0+
