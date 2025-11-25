# CSS & Color System Context

## Overview

Proyek thesis repository ini menggunakan **Tailwind CSS default colors** tanpa custom color palette. Semua komponen harus menggunakan warna bawaan Tailwind untuk konsistensi.

---

## Color Palette

### Primary Colors (Interactive & Accent)

```
indigo-50   → #EEF2FF  (lightest, backgrounds)
indigo-100  → #E0E7FF  (hover backgrounds)
indigo-200  → #C7D2FE  (borders, rings)
indigo-300  → #A5B4FC  (active text on dark)
indigo-400  → #818CF8  (icons, highlights)
indigo-500  → #6366F1  (primary buttons)
indigo-600  → #4F46E5  (primary button hover)
indigo-700  → #4338CA  (pressed states)
```

**Penggunaan:**
- Primary buttons: `bg-indigo-500 hover:bg-indigo-600`
- Links: `text-indigo-600 hover:text-indigo-700`
- Focus rings: `focus:ring-indigo-200 focus:border-indigo-300`
- Active sidebar items: `bg-indigo-400/15 text-indigo-300 border-indigo-400`

### Neutral Colors (Text & Backgrounds)

```
slate-50    → #F8FAFC  (page background)
slate-100   → #F1F5F9  (card hover, muted bg)
slate-200   → #E2E8F0  (borders, dividers)
slate-300   → #CBD5E1  (disabled text, sidebar text)
slate-400   → #94A3B8  (placeholder, muted text)
slate-500   → #64748B  (secondary text, icons)
slate-600   → #475569  (body text)
slate-700   → #334155  (dark hover bg on sidebar)
slate-800   → #1E293B  (sidebar background, headings)
slate-900   → #0F172A  (darkest text)
```

**Penggunaan:**
- Page background: `bg-slate-50`
- Card background: `bg-white`
- Body text: `text-slate-800` atau `text-slate-600`
- Muted/secondary text: `text-slate-500`
- Borders: `border-slate-200`
- Sidebar background: `bg-slate-800`
- Sidebar text: `text-slate-300`, `text-slate-400`

### Status Colors

```css
/* Success */
emerald-50  → #ECFDF5  (light background)
emerald-500 → #10B981  (text, icons)
emerald-600 → #059669  (darker variant)

/* Warning */
amber-50    → #FFFBEB  (light background)
amber-500   → #F59E0B  (text, icons)
amber-600   → #D97706  (darker variant)

/* Error/Danger */
red-50      → #FEF2F2  (light background)
red-500     → #EF4444  (text, icons)
red-600     → #DC2626  (darker variant)

/* Info */
blue-50     → #EFF6FF  (light background)
blue-500    → #3B82F6  (text, icons)
blue-600    → #2563EB  (darker variant)
```

### Accent Color (Logout, Warnings)

```
orange-400  → #FB923C  (hover states)
orange-500  → #F97316  (primary orange)
```

---

## Component Patterns

### Buttons

```html
<!-- Primary Button -->
<button class="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200">
  Primary Action
</button>

<!-- Secondary Button -->
<button class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-200">
  Secondary Action
</button>

<!-- Danger Button -->
<button class="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-200">
  Delete
</button>

<!-- Ghost Button -->
<button class="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-800">
  Cancel
</button>
```

### Cards

```html
<div class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md">
  <h3 class="text-lg font-semibold text-slate-800">Card Title</h3>
  <p class="mt-2 text-sm text-slate-600">Card content goes here.</p>
</div>
```

### Form Inputs

```html
<input
  type="text"
  class="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-200"
  placeholder="Enter value..."
/>

<!-- With error state -->
<input
  type="text"
  class="w-full rounded-lg border border-red-300 px-4 py-2.5 text-sm text-slate-700 transition focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-200"
/>
```

### Badges/Tags

```html
<!-- Status badges -->
<span class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600">
  Published
</span>

<span class="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-600">
  Draft
</span>

<span class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
  Archived
</span>
```

### Tables

```html
<table class="w-full">
  <thead>
    <tr class="border-b border-slate-200 bg-slate-50">
      <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Column</th>
    </tr>
  </thead>
  <tbody class="divide-y divide-slate-200">
    <tr class="transition hover:bg-slate-50">
      <td class="px-4 py-3 text-sm text-slate-700">Data</td>
    </tr>
  </tbody>
</table>
```

---

## Admin Sidebar Pattern

### Background & Structure
```html
<aside class="bg-slate-800 w-64">
  <!-- Content -->
</aside>
```

### Section Headers
```html
<p class="px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
  Section Title
</p>
```

### Navigation Links
```html
<!-- Inactive state -->
<a class="group flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-slate-300 transition hover:bg-slate-700/50 hover:text-white">
  <i data-lucide="icon" class="h-4 w-4 text-slate-500 group-hover:text-indigo-400"></i>
  <span>Menu Item</span>
</a>

<!-- Active state -->
<a class="group flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium bg-indigo-400/15 text-indigo-300 border-l-2 border-indigo-400">
  <i data-lucide="icon" class="h-4 w-4 text-indigo-400"></i>
  <span>Active Item</span>
</a>
```

### Logout Button
```html
<a class="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-orange-400/10 hover:text-orange-400">
  <i data-lucide="log-out" class="h-4 w-4 text-slate-500 group-hover:text-orange-400"></i>
  <span>Logout</span>
</a>
```

---

## Admin Topbar Pattern

```html
<header class="sticky top-0 z-20 border-b border-slate-200 bg-white">
  <div class="flex items-center justify-between px-4 py-3">
    <!-- Left: Toggle + Title -->
    <div class="flex items-center gap-4">
      <button class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700">
        <i data-lucide="menu" class="h-5 w-5"></i>
      </button>
      <h1 class="text-lg font-semibold text-slate-800">Page Title</h1>
    </div>

    <!-- Right: Actions -->
    <div class="flex items-center gap-3">
      <button class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700">
        <i data-lucide="bell" class="h-5 w-5"></i>
      </button>
    </div>
  </div>
</header>
```

---

## Flash Messages / Alerts

```html
<!-- Success -->
<div class="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
  <div class="flex items-start gap-3">
    <i data-lucide="check-circle" class="h-5 w-5 text-emerald-500"></i>
    <p class="text-sm text-emerald-700">Operation completed successfully.</p>
  </div>
</div>

<!-- Error -->
<div class="rounded-lg border border-red-200 bg-red-50 p-4">
  <div class="flex items-start gap-3">
    <i data-lucide="alert-circle" class="h-5 w-5 text-red-500"></i>
    <p class="text-sm text-red-700">An error occurred.</p>
  </div>
</div>

<!-- Warning -->
<div class="rounded-lg border border-amber-200 bg-amber-50 p-4">
  <div class="flex items-start gap-3">
    <i data-lucide="alert-triangle" class="h-5 w-5 text-amber-500"></i>
    <p class="text-sm text-amber-700">Please review before continuing.</p>
  </div>
</div>

<!-- Info -->
<div class="rounded-lg border border-blue-200 bg-blue-50 p-4">
  <div class="flex items-start gap-3">
    <i data-lucide="info" class="h-5 w-5 text-blue-500"></i>
    <p class="text-sm text-blue-700">Here's some helpful information.</p>
  </div>
</div>
```

---

## Modal / Dialog

```html
<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
  <div class="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
    <h2 class="text-lg font-semibold text-slate-800">Modal Title</h2>
    <p class="mt-2 text-sm text-slate-600">Modal content goes here.</p>

    <div class="mt-6 flex justify-end gap-3">
      <button class="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
        Cancel
      </button>
      <button class="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-600">
        Confirm
      </button>
    </div>
  </div>
</div>
```

---

## Migration Guide: Old → New Colors

Jika menemukan warna lama (custom palette), ganti dengan padanan berikut:

| Old (Custom) | New (Tailwind Default) |
|--------------|------------------------|
| `navy-*` | `slate-*` |
| `carolina-*` | `indigo-*` |
| `warmth-*` | `orange-*` atau `amber-*` |
| `bg-navy-800` | `bg-slate-800` |
| `text-navy-200` | `text-slate-300` |
| `text-navy-300` | `text-slate-400` |
| `text-navy-400` | `text-slate-500` |
| `bg-carolina-400` | `bg-indigo-400` |
| `text-carolina-300` | `text-indigo-300` |
| `text-carolina-400` | `text-indigo-400` |
| `border-carolina-400` | `border-indigo-400` |
| `bg-carolina-400/15` | `bg-indigo-400/15` |
| `hover:bg-navy-700` | `hover:bg-slate-700` |
| `hover:text-warmth-400` | `hover:text-orange-400` |
| `border-navy-700` | `border-slate-700` |

---

## Files That May Need Updates

Cek file-file berikut untuk memastikan konsistensi warna:

### Admin Views
- `views/partials/admin-sidebar.ejs` ✅ (sudah diupdate)
- `views/partials/admin-topbar.ejs`
- `views/admin/**/*.ejs` (semua halaman admin)

### Public Views
- `views/layouts/main.ejs` ✅ (sudah diupdate)
- `views/public/**/*.ejs`

### Partials
- `views/partials/flash.ejs`
- `views/partials/breadcrumbs.ejs`
- `views/partials/pagination.ejs`

---

## Design Principles

1. **Clarity First**: Gunakan kontras yang cukup untuk readability
2. **Consistent Spacing**: Gunakan Tailwind spacing scale (px-4, py-2, gap-3, dll)
3. **Subtle Transitions**: `transition` class untuk hover/focus states
4. **Accessible Focus**: Selalu sertakan focus states yang visible
5. **Light Theme**: Background terang (slate-50, white) dengan text gelap (slate-800)
6. **Dark Sidebar**: Admin sidebar menggunakan slate-800 untuk kontras

---

## Quick Reference

```
Page Background:     bg-slate-50
Card Background:     bg-white
Primary Text:        text-slate-800
Secondary Text:      text-slate-600
Muted Text:          text-slate-500
Borders:             border-slate-200
Primary Action:      bg-indigo-500 hover:bg-indigo-600
Focus Ring:          focus:ring-indigo-200
Sidebar BG:          bg-slate-800
Sidebar Text:        text-slate-300
Sidebar Active:      bg-indigo-400/15 text-indigo-300
```
