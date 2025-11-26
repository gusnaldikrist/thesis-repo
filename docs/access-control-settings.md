# Access Control: Settings Menu (Super Admin Only)

## Overview

Menu **Settings** (branding, contact, about) sekarang hanya bisa diakses oleh **SUPER_ADMIN**. User dengan role **ADMIN** tidak bisa melihat menu Settings di sidebar dan akan mendapat error **403 Forbidden** jika mencoba mengakses URL Settings secara langsung.

## Changes Made

### 1. **Route Protection** (src/routes/admin.js)

Semua route settings sekarang menggunakan middleware `requireSuperAdmin`:

```javascript
// Settings routes - SUPER_ADMIN only
router.get('/admin/settings', requireSuperAdmin, settingsIndex);
router.post('/admin/settings/branding', requireSuperAdmin, csrfVerify, ...);
router.post('/admin/settings/contact', requireSuperAdmin, csrfVerify, settingsUpdateContact);
router.post('/admin/settings/about', requireSuperAdmin, csrfVerify, settingsUpdateAbout);
```

**Protected Routes:**
- `GET /admin/settings` - Settings page
- `POST /admin/settings/branding` - Update branding (logo, name, etc.)
- `POST /admin/settings/contact` - Update contact info
- `POST /admin/settings/about` - Update about page

### 2. **UI Hiding** (views/partials/admin-sidebar.ejs)

Menu Settings di sidebar hanya ditampilkan untuk SUPER_ADMIN:

```ejs
<% if (isSuperAdmin) { %>
<a href="/admin/settings" ...>
  <i data-lucide="settings" ...></i>
  <span>Settings</span>
</a>
<% } %>
```

## Access Matrix

| Feature | SUPER_ADMIN | ADMIN |
|---------|-------------|-------|
| View Settings Menu | ✅ Yes | ❌ No |
| Access Settings Page | ✅ Yes | ❌ 403 Forbidden |
| Update Branding | ✅ Yes | ❌ 403 Forbidden |
| Update Contact | ✅ Yes | ❌ 403 Forbidden |
| Update About | ✅ Yes | ❌ 403 Forbidden |

## Testing

### Test as SUPER_ADMIN

1. Login sebagai `superadmin`
2. ✅ Menu "Settings" muncul di sidebar
3. ✅ Klik Settings → bisa akses halaman Settings
4. ✅ Bisa update branding, contact, about

### Test as ADMIN

1. Login sebagai user ADMIN (yang dibuat super admin)
2. ✅ Menu "Settings" **TIDAK muncul** di sidebar
3. ❌ Akses langsung ke `/admin/settings` → **403 Forbidden**
4. ❌ POST ke `/admin/settings/branding` → **403 Forbidden**
5. ❌ POST ke `/admin/settings/contact` → **403 Forbidden**
6. ❌ POST ke `/admin/settings/about` → **403 Forbidden**

### Expected Logs (ADMIN trying to access Settings)

```
[Auth] Checking role access. User: admin1 Role: ADMIN Required roles: [ 'SUPER_ADMIN' ] Path: /admin/settings
[Auth] 403 Forbidden - User role: ADMIN Required roles: [ 'SUPER_ADMIN' ]
```

## Rationale

**Why Settings should be SUPER_ADMIN only:**

1. **Branding Settings** - Changes logo, site name, tagline → affects entire site appearance
2. **Contact Settings** - Changes official contact info → important institutional data
3. **About Settings** - Changes institutional information → sensitive content
4. **Security** - Prevents ADMIN from making unauthorized system-wide changes
5. **Accountability** - Only highest privilege level can modify system settings

## Other SUPER_ADMIN Only Features

For reference, features that also require SUPER_ADMIN:

- **Backup & Restore** - Full database backup and restore operations
- **User Management** - Create admin accounts, reset passwords
- **Settings** - System-wide configuration (NEW)

## Deployment

Changes affect:
- `src/routes/admin.js` - Route middleware
- `views/partials/admin-sidebar.ejs` - UI visibility

To deploy:
```bash
# On AWS EC2
cd /var/www/thesis-repo
git pull origin main
pm2 reload thesis-repo
```

No database migration required.

---

**Last Updated**: 2025-01-26
**Version**: 1.0
