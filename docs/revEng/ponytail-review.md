# Ponytail Review — SUAKA (thesis-repo)

> Scope: over-engineering & complexity only. One finding per line.
> Tidak ada fix yang diaplikasikan — hanya daftar.

---

## `src/utils/moduleLoader.js`

`L1-29: yagni:` Seluruh file ini adalah infrastruktur untuk "optional import with fallback" — sebuah layer khusus yang hanya digunakan untuk mendukung stub sandbox. Di production, `npm install` selalu dijalankan. Ganti semua `optionalImport`/`optionalDefaultImport` call dengan `import` langsung, hapus `moduleLoader.js` dan seluruh `src/utils/stubs/`.

---

## `src/utils/stubs/` (18 file, ~16 KB total)

`L1-18-files: delete:` 18 stub file (express, redis, helmet, passport, dll) untuk mode offline sandbox. Tidak ada use case production. Hapus seluruh direktori. Dependensi seharusnya `npm install`.

---

## `src/utils/http.js`

`L1-27: yagni:` Wrapper tipis atas `express` yang hanya re-export `express.static`, `express.json`, `express.urlencoded`, dan `express.Router` dengan fallback ke noop untuk mode stub. Karena stubs dihapus (lihat atas), file ini bisa dihapus — caller import `express` langsung.

---

## `src/app.js`

`L24-29: delete:` 4 baris `optionalDefaultImport` untuk helmet, compression, cookieParser, csurf. Setelah stubs dihapus, jadikan `import helmet from 'helmet'` biasa.

`L48-117: shrink:` Blok null-check panjang untuk mengecek apakah `helmet` adalah fungsi sebelum digunakan (`typeof helmet === 'function' ? helmet : typeof helmet?.default === 'function' ? helmet.default : null`), lalu puluhan `if (typeof helmet.frameguard === 'function')`. Setelah import langsung, tidak perlu satu pun cek ini — tinggal `app.use(helmet(...))`.

`L124-133: shrink:` Pola null-check yang sama untuk `compression`. Ganti dengan `import compression from 'compression'; app.use(compression())`.

`L193-201: shrink:` Pola null-check yang sama untuk `cookieParser`. Ganti dengan `import cookieParser from 'cookie-parser'; app.use(cookieParser(...))`.

`L204-213: shrink:` `applyTemplateVariables` — loop manual untuk interpolasi `{{key}}` di string. Ganti dengan satu line: `str.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? '')`.

`L215-315: shrink:` Blok middleware i18n 100 baris — sebagian besar untuk mendefinisikan ulang `translate` dan `translatePlural` wrapper yang handle edge case stub i18n. Setelah stubs dihapus, ini menjadi ~15 baris wrapper tipis yang memanggil `req.__` dan `req.__n` langsung.

`L324-387: delete:` ~60 baris komentar kode deprecated (`csurf` lama). Sudah diganti custom CSRF — hapus noise ini.

---

## `src/middleware/methodOverride.js`

`L8-11: shrink:` `if (typeof next === 'function') { next(); }` — Express selalu passes valid `next`. Cukup `next()`. Pola ini muncul 2x di file ini.

`L38-40: shrink:` Sama — `if (typeof next === 'function') next()` → `next()`.

---

## `src/middleware/rateLimit.js`

`L7-12: shrink:` Pola `typeof rateLimitModule === 'function' ? rateLimitModule : typeof rateLimitModule?.default === 'function' ? rateLimitModule.default : null` — setelah stubs dihapus, cukup `import rateLimit from 'express-rate-limit'`.

`L14-18: delete:` `noopMiddleware` hanya diperlukan karena stubs bisa return null. Tanpa stubs, tidak pernah dipakai.

`L49-50: delete:` Field `limit` dan `max` keduanya di-set ke nilai yang sama di setiap rate limiter (3 kali). `express-rate-limit` v6+ pakai `limit`, `max` adalah alias deprecated — hapus duplikasi, pakai satu saja.

---

## `src/middleware/sanitize.js`

`L3-9: shrink:` Pola null-check `xss` yang sama karena stubs. Setelah stubs dihapus: `import xss from 'xss'`.

`L25: shrink:` `Buffer.isBuffer?.(value)` — optional chaining tidak diperlukan, `Buffer` selalu tersedia di Node.js.

`L29-32: shrink:` Reduce untuk build object dari entries — gunakan `Object.fromEntries(Object.entries(value).map(([k,v]) => [k, sanitizeValue(v)]))`, 1 baris.

---

## `src/config/session.js`

`L7-18: yagni:` `isPlaceholderSecret` dan `getRequiredSecret` — fungsi helper yang hanya dipanggil 1x di file ini (dan `isPlaceholderSecret` juga di-duplikasi persis di `src/middleware/csrfProtection.js:15-18`). Inline atau ekstrak ke satu tempat.

`L26-79: yagni:` `createRedisStoreClass` membuat custom `RedisSessionStore` class (54 baris) yang implement `express-session Store` secara manual. Ada package `connect-redis` yang melakukan hal ini — ganti dengan `import { RedisStore } from 'connect-redis'`, hapus 54 baris.

---

## `src/middleware/csrfProtection.js`

`L15-18: delete:` Duplikat `isPlaceholderSecret` — sama persis seperti di `session.js:7-10`. Ekstrak ke shared util.

---

## `src/services/cacheService.js`

`L10-16: shrink:` `normalizeTtl` — `Math.ceil(Math.max(DEFAULT_TTL_SECONDS, Number(ttlSeconds) || DEFAULT_TTL_SECONDS))` bisa jadi 1 baris.

`L25-40: shrink:` `sanitizeSegment` 15 baris. Karena object-case hanya memanggil `JSON.stringify` lalu rekursi, simplifikasi: `seg == null ? 'null' : String(typeof seg === 'object' ? JSON.stringify(seg) : seg).trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9:_-]/g, '_')`.

`L118-120: delete:` Pengecekan terpisah `if (entry) memoryStore.delete(key)` setelah `isEntryValid` — tulis `memoryStore.delete(key)` tanpa cek (harmless to delete a non-existent key).

---

## `src/utils/inputSanitizer.js`

`L126-160: shrink:` `isValidEmail` 34 baris dengan manual regex + split + domain-part loop. Validator `email` dari Zod (sudah ada di deps) adalah 1 baris: `z.string().email().safeParse(email).success`.

`L258-268: delete:` `weakPasswords` array blocklist 6 password — ini trivially bypassed (`Password@123`, `Admin123456`) dan gives false confidence. Hapus blocklist, pertahankan hanya aturan complexity rules di atasnya.

---

## `src/services/methodCacheVersion.js`

`L1-13: shrink:` File terpisah hanya untuk satu module-level counter + 2 getter/setter. Inline ke consumer — atau jika perlu isolated, cukup `export let v = 0; export const bump = () => ++v;`, 2 baris bukan 14.

---

## `src/middleware/layout.js`

`L4-7: shrink:` `const chosenLayout = layoutName || defaultLayout; const viewData = data || {}; const sharedLocals = {...(res.locals||{})}` — optional chaining dan spread sudah cukup, tidak perlu variable per variable: langsung pakai `layoutName ?? defaultLayout` dan `{ ...res.locals, ...data }`.

---

## `src/routes/admin.js`

`L100-108: yagni:` Inline rate limiter config `embargoReleaseLimit` yang hanya dipakai sekali. Bisa langsung `createRateLimiter({...})` di baris route tanpa variable terpisah.

---

## Summary

| Category | Files | Findings |
|----------|-------|---------|
| `delete:` | stubs/ (18 files), comments, blocklist | 21 + |
| `yagni:` | moduleLoader, http, session store class, layout vars | 6 |
| `shrink:` | app.js, sanitizer, cacheService, methodOverride | 14 |
| `stdlib:` | connect-redis, z.string().email() | 2 |

**net: -400 lines possible** (konservatif, belum termasuk eliminasi stubs ~300 baris + app.js cleanup)
