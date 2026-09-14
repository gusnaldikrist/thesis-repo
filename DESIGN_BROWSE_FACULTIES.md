---
name: SUAKA Browse Faculties — Academic Split Dossier
description: Semantic Design System specification for SUAKA's Browse by Faculty interface redesign. Master-Detail 5:7 dossier layout, high-density academic cataloging, zero accreditation badges, direct prodi search deep-linking, Slate-Indigo palette.
colors:
  surface: "#f8fafc"
  surface-dim: "#f1f5f9"
  surface-bright: "#ffffff"
  surface-container-lowest: "#ffffff"
  surface-container-low: "#f8fafc"
  surface-container: "#f1f5f9"
  surface-container-high: "#e2e8f0"
  surface-container-highest: "#cbd5e1"
  on-surface: "#0f172a"
  on-surface-variant: "#475569"
  outline: "#e2e8f0"
  outline-variant: "#cbd5e1"
  primary: "#0f172a"
  on-primary: "#ffffff"
  primary-container: "#1e293b"
  on-primary-container: "#f8fafc"
  secondary: "#4f46e5"
  on-secondary: "#ffffff"
  secondary-container: "#eef2ff"
  on-secondary-container: "#3730a3"
  tertiary: "#059669"
  on-tertiary: "#ffffff"
  tertiary-container: "#ecfdf5"
  on-tertiary-container: "#065f46"
  background: "#f8fafc"
  on-background: "#0f172a"
  border: "#e2e8f0"
  border-strong: "#cbd5e1"
  accent: "#4f46e5"
  accent-hover: "#4338ca"
  accent-light: "#eef2ff"
  text-main: "#0f172a"
  text-body: "#334155"
  text-muted: "#64748b"
  text-faint: "#94a3b8"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3vw, 2.25rem)"
    fontWeight: "700"
    lineHeight: "1.2"
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: "600"
    lineHeight: "1.3"
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: "600"
    lineHeight: "1.4"
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: "400"
    lineHeight: "1.6"
    letterSpacing: "normal"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: "600"
    lineHeight: "1.2"
    letterSpacing: "0.05em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
---

# Design System: SUAKA Browse by Faculty (Split Dossier)

## 1. Visual Theme & Atmosphere
- **Aesthetic Identity**: Intellectual Clarity & Academic Authority. An authentic university repository experience balancing archival density with calm, restrained visual ergonomics.
- **Atmosphere Spectrum**:
  - **Density: 6/10 (Daily App Balanced)** — Structured data cards, tight information grouping, clear whitespace rhythm without excessive padding or hollow voids.
  - **Variance: 5/10 (Offset Asymmetric)** — 5:7 Master–Detail split layout. The left rail acts as an interactive directory while the right canvas expands into an institutional dossier.
  - **Motion: 4/10 (Fluid CSS & Restrained Transitions)** — Micro-transitions for active state highlights (`150ms ease-out`), subtle tactile button depressions (`active:scale-[0.99]`), and zero disorienting layout shifts.
- **Emotional Signature**: Serious, trustworthy, transparent, and effortlessly navigable for university researchers, students, and external academics.

---

## 2. Color Palette & Roles

| Token Name | Hex Code | Semantic Role & Surface Application |
|:---|:---|:---|
| **Canvas Background** | `#F8FAFC` | Primary page background (`slate-50`), soft on eyes for extended reading sessions |
| **Card Surface** | `#FFFFFF` | Elevated container fill for master rail items and detail stage panels |
| **Subtle Neutral Surface** | `#F1F5F9` | Secondary card fills, search input backgrounds, tag container fills (`slate-100`) |
| **Primary Ink (Dark Slate)** | `#0F172A` | Page headings, faculty titles, core metric numbers (`slate-900`) |
| **Body Slate** | `#334155` | Institutional descriptions, English faculty titles, department names (`slate-700`) |
| **Muted Slate** | `#64748B` | Sub-labels, metadata hints, thesis count labels (`slate-500`) |
| **Border Subtle** | `#E2E8F0` | Structural 1px boundary lines, card borders, grid dividers (`slate-200`) |
| **Border Strong** | `#CBD5E1` | Focused input borders, active component outlines (`slate-300`) |
| **Accent Indigo** | `#4F46E5` | Primary action button, active faculty rail border highlight, primary badges (`indigo-600`) |
| **Accent Indigo Light** | `#EEF2FF` | Background tint for active rail indicator, department action pills (`indigo-50`) |
| **Accent Indigo Hover** | `#4338CA` | Hover state for primary buttons and interactive links (`indigo-700`) |
| **Tertiary Emerald** | `#059669` | Open Access status indicators and verified metric numbers (`emerald-600`) |
| **Tertiary Emerald Light** | `#ECFDF5` | Background for Open Access chips and badges (`emerald-50`) |

> [!IMPORTANT]
> **Banned Colors**: Absolute black (`#000000`) is strictly prohibited. Neon glow gradients, AI purple/magenta shadows, and multicolored badge sets are banned. The palette remains strictly anchored in Slate neutrals with singular Indigo accentuation.

---

## 3. Typography Rules

- **Font Family**: `Inter, system-ui, sans-serif` (self-hosted local woff2, zero Google Fonts CDN requests).
- **Metric Tabular Encodings**: **Mandatory** `tabular-nums` on all quantitative counts (thesis count, department count, open-access count) to preserve vertical alignment.
- **Hierarchy & Scale**:
  - **Display / Page Header** (`text-2xl lg:text-3xl`, `font-bold`, `tracking-tight`, `text-slate-900`): "Direktori Fakultas & Program Studi".
  - **Dossier Headline** (`text-xl lg:text-2xl`, `font-bold`, `text-slate-900`): Selected Faculty Name (e.g., "Fakultas Komunikasi dan Informasi").
  - **Section Title** (`text-base lg:text-lg`, `font-semibold`, `text-slate-900`): "Daftar Program Studi" and "Fokus & Tren Riset".
  - **Body / Abstract** (`text-sm`, `leading-relaxed`, `text-slate-600`): Faculty overview text and English secondary titles.
  - **Metadata Label** (`text-xs`, `font-semibold`, `uppercase`, `tracking-wider`, `text-slate-500`): "KODE FAKULTAS", "TOTAL KARYA", "PROGRAM STUDI".
- **Banned Typography Patterns**: No emojis anywhere in UI headers, cards, or buttons. No generic serifs (`Times New Roman`, `Georgia`). No decorative cursive or display script fonts.

---

## 4. Component Stylings & Layout Architecture

### A. Global Layout Shell
- **Container**: Centered container constrained to `max-w-7xl` (1280px) with `px-4 sm:px-6 lg:px-8` and `py-8`.
- **Breadcrumb Navigation**: Minimalist chevron breadcrumbs: `Beranda` / `Penelusuran` / `Jelajahi Fakultas`.
- **Header Block**: Page title paired with institutional context subtitle and total repository coverage stats banner.

### B. Master Rail (Left Column — 5/12 Grid on Desktop)
- **Role**: Instant faculty selector and directory navigation.
- **Sticky Behavior**: `sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2` for seamless vertical scanning.
- **Live Search Filter**: Compact text input with embedded search icon (`h-4 w-4 text-slate-400`) at the top of the rail for instant client-side faculty name filtering via Alpine.js.
- **Faculty Selector Item**:
  - **Inactive State**: `bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50/70 rounded-lg p-4 transition-all duration-150 cursor-pointer`.
  - **Active State**: `bg-white border-l-4 border-l-indigo-600 border-slate-300 shadow-sm rounded-lg p-4 ring-1 ring-slate-200/50`.
  - **Card Inner Anatomy**:
    - Top row: Faculty abbreviation badge (`text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700`) + prodi count badge (`text-xs text-slate-500`).
    - Middle: Full Faculty Name (`text-sm font-semibold text-slate-900`).
    - Bottom row: Total thesis volume with book-open icon (`text-xs text-slate-500 font-medium tabular-nums`) + subtle chevron right indicator (`h-4 w-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-transform`).

### C. Detail Dossier Stage (Right Column — 7/12 Grid on Desktop)
- **Role**: Comprehensive institutional dossier for the actively selected faculty.
- **Hero Card / Header Dossier**:
  - Crisp white surface (`bg-white rounded-lg border border-slate-200 p-6 shadow-sm`).
  - Top badge line: Faculty code + University division tag.
  - Large Faculty Title (`text-2xl font-bold text-slate-900`).
  - Secondary English Designation (`text-sm italic text-slate-500 mt-0.5`).
  - **Stats Strip (3 Columns)**:
    1. Total Program Studi (`text-2xl font-bold text-indigo-600 tabular-nums` + `text-xs text-slate-500 uppercase font-semibold`).
    2. Total Skripsi Terindeks (`text-2xl font-bold text-slate-900 tabular-nums` + `text-xs text-slate-500 uppercase font-semibold`).
    3. Akses Terbuka (`text-2xl font-bold text-emerald-600 tabular-nums` + `text-xs text-slate-500 uppercase font-semibold`).

### D. Department Cards Grid (Prodi Directory)
- **Grid Structure**: 1-column on tablet, 2-column grid on desktop (`grid grid-cols-1 md:grid-cols-2 gap-4 mt-4`).
- **Card Styling**:
  - White surface with 1px border (`bg-white rounded-lg border border-slate-200 p-5 hover:border-indigo-200 hover:shadow-md transition-all duration-150`).
  - **Top Row**: Degree Badge (e.g., `S1` or `D3` in `bg-slate-100 text-slate-700 font-semibold text-xs px-2 py-0.5 rounded`) + Thesis Count pill (`tabular-nums text-xs font-medium text-slate-500`).
  - **Center**: Department Name (`text-base font-semibold text-slate-900 mt-2 mb-1 group-hover:text-indigo-600 transition-colors`).
  - **Accreditation Badge**: **ABSOLUTELY OMITTED** (no accreditation badges per confirmed requirements).
  - **Action Button / Direct Refined Search CTA**:
    - Text: "Telusuri Koleksi Skripsi" with trailing `arrow-right` icon.
    - Style: Full-width button or anchor link with `bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white font-medium text-xs py-2 px-3 rounded-md transition-colors flex items-center justify-between mt-4`.
    - **Functional Destination**: Directly navigates to `/search?department=<id>`, which automatically checks the prodi filter in Advanced Search refine results.

### E. Research Topics & Keyword Focus Section
- **Location**: Anchored below the department grid within the right dossier canvas.
- **Card Styling**: Subtle slate container (`bg-slate-50/70 rounded-lg border border-slate-200 p-5 mt-6`).
- **Topic Cloud**: Interlocking keyword chips (`bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-600 text-xs font-medium text-slate-700 px-3 py-1.5 rounded-full transition-colors inline-flex items-center gap-1.5 mr-2 mb-2`).
- **Function**: Clicking any topic chip deep-links to `/search?q=<topic>&faculty=<facultyId>`.

---

## 5. Responsive Behavior & Mobile Reflow

- **Desktop (>= 1024px)**: Full Split Dossier 5:7 columns. Left rail sticky, right detail stage scrolls naturally.
- **Tablet / Small Desktop (768px - 1023px)**: Left rail converts to a compact grid or horizontal scrollable faculty selector pills, right stage renders underneath.
- **Mobile (< 768px)**:
  - Single column linear reflow.
  - Sticky horizontal pill selector at the top with `overflow-x-auto no-scrollbar` allowing 1-tap switching between faculties.
  - Active faculty detail stage rendered directly below.
  - Department cards render full-width with large tap targets (minimum 44px height for touch ergonomics).

---

## 6. Motion & Micro-Interactions

- **Active State Transition**: When switching faculties in the rail, the right dossier smoothly updates via Alpine.js with subtle opacity fade (`transition-opacity duration-150 ease-out`).
- **Hover Micro-Feedback**:
  - Master rail cards: 1px border highlight shift (`border-slate-200` to `border-slate-300`) and slight chevron nudge (`translate-x-0.5`).
  - Department cards: Border shift to `border-indigo-200` and soft shadow lift (`shadow-sm` to `shadow-md`).
- **Search Keypress**: Live client-side filtering on the left master rail triggers without debounce lag or page reloading.

---

## 7. Anti-Patterns & Explicit Bans

1. **NO Accreditation Badges**: Do not display any "Akreditasi Unggul", "A", or "B" badges anywhere on the prodi cards.
2. **NO Separate Department Detail Pages**: Eliminates standalone `/browse/departments/:id` views. Users jump directly to `/search?department=:id`.
3. **NO Public Login Buttons**: Guest visitors are 100% anonymous. Navigation bars and content areas must never show a "Login" or "Masuk" button.
4. **NO Pure Black (`#000000`)**: Always use Dark Slate (`#0F172A`) for deep contrast.
5. **NO Neon / AI Gradients**: No purple glowing borders, no rainbow gradients, no holographic card backgrounds.
6. **NO Emojis in Text/Headers**: Professional academic typography only (Lucide SVG icons for interface semantics).
7. **NO Layout Shift on Selection**: Selection change must not trigger page jump or vertical recalculation.
