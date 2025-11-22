# Panduan Statistics Dashboard

## Deskripsi
Panduan untuk menggunakan dashboard statistik dan analytics pada repository thesis.

---

## Akses Statistics Dashboard

**Public URL:** `/statistics`
**Admin URL:** `/admin/statistics`

**Perbedaan:**
- **Public:** View-only, statistik agregat
- **Admin:** Full access, dapat export, filter advanced

---

## Public Statistics Page

### Overview

**URL:** `/statistics`

**Dashboard Layout:**

```
┌─────────────────────────────────────────────────┐
│  📊 Repository Statistics                       │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌─── Overview Cards ─────────────────────┐    │
│  │                                         │    │
│  │  📚 Total Theses    👁 Total Views     │    │
│  │     1,234              45,678           │    │
│  │                                         │    │
│  │  ⬇ Total Downloads  🎓 Departments     │    │
│  │     12,345             25               │    │
│  │                                         │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  ═══════════════════════════════════════════   │
│                                                 │
│  📑 Tabs Navigation                             │
│  ┌────────┬──────────┬──────────┬──────────┐   │
│  │Overview│Methodology│Keywords │ Trends  │   │
│  └────────┴──────────┴──────────┴──────────┘   │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Tab 1: Overview

**Charts:**

**1. Thesis by Faculty (Bar Chart)**
```
┌─────────────────────────────────────────────┐
│  Thesis Distribution by Faculty             │
├─────────────────────────────────────────────┤
│                                             │
│  Fakultas Teknik        ████████████  345   │
│  Fakultas Ekonomi       ██████████    234   │
│  Fakultas Hukum         ████████      189   │
│  Fakultas Pertanian     ██████        145   │
│  Fakultas MIPA          ████          98    │
│                                             │
└─────────────────────────────────────────────┘
```

**2. Thesis by Department (Bar Chart)**
```
┌─────────────────────────────────────────────┐
│  Top 10 Departments                         │
├─────────────────────────────────────────────┤
│                                             │
│  Teknik Informatika     ███████████  156    │
│  Manajemen              █████████    145    │
│  Akuntansi              ████████     132    │
│  Teknik Sipil           ███████      102    │
│  Hukum Pidana           ██████       89     │
│  ...                                        │
│                                             │
│  [View All Departments →]                   │
│                                             │
└─────────────────────────────────────────────┘
```

**3. Publications Timeline (Line Chart)**
```
┌─────────────────────────────────────────────┐
│  Publications Over Time                     │
├─────────────────────────────────────────────┤
│                                             │
│  200│            ╱╲                         │
│  150│          ╱    ╲      ╱╲               │
│  100│        ╱        ╲  ╱    ╲             │
│   50│    ╱╲            ╲╱        ╲          │
│    0└────────────────────────────────────   │
│      2020  2021  2022  2023  2024           │
│                                             │
│  📈 Total: 1,234 theses                     │
│  📅 Period: 2020-2024                       │
│                                             │
└─────────────────────────────────────────────┘
```

**4. 30-Day Activity Timeline**
```
┌─────────────────────────────────────────────┐
│  Activity Timeline (Last 30 Days)           │
├─────────────────────────────────────────────┤
│                                             │
│  Views      ████████████████  2,345 (+12%)  │
│  Downloads  ████████████      1,234 (+8%)   │
│                                             │
│  📊 Daily Average:                          │
│     • Views: 78/day                         │
│     • Downloads: 41/day                     │
│                                             │
│  ┌─ Chart ────────────────────────────────┐ │
│  │                                        │ │
│  │   500│    ╱╲      ╱╲                  │ │
│  │   400│  ╱    ╲  ╱    ╲                │ │
│  │   300│╱        ╲╱      ╲               │ │
│  │   200└───────────────────────────────  │ │
│  │       1    7    14   21   28   30     │ │
│  │                                        │ │
│  │   Legend: ── Views  ── Downloads       │ │
│  └────────────────────────────────────────┘ │
│                                             │
└─────────────────────────────────────────────┘
```

**5. Top Viewed Theses**
```
┌─────────────────────────────────────────────┐
│  🔥 Most Viewed Theses                      │
├─────────────────────────────────────────────┤
│  Rank │ Title              │ Views │ ↑/↓   │
│  ──────┼────────────────────┼───────┼────── │
│   1   │ Implementation...  │ 1,234 │ +15%  │
│   2   │ Analysis of...     │   987 │ +8%   │
│   3   │ Design and...      │   856 │ -2%   │
│   4   │ Development...     │   745 │ +22%  │
│   5   │ Evaluation...      │   689 │ +5%   │
│                                             │
│  🔼 = Trending Up    🔽 = Trending Down     │
│  [View Full List →]                         │
└─────────────────────────────────────────────┘
```

**6. Top Downloaded Theses**
```
┌─────────────────────────────────────────────┐
│  ⬇ Most Downloaded Theses                  │
├─────────────────────────────────────────────┤
│  Rank │ Title              │ DLs   │ Eng.  │
│  ──────┼────────────────────┼───────┼────── │
│   1   │ Implementation...  │  456  │ 37%   │
│   2   │ Machine Learning.. │  389  │ 39%   │
│   3   │ Deep Learning...   │  345  │ 35%   │
│   4   │ IoT System...      │  312  │ 42%   │
│   5   │ Web Application... │  289  │ 31%   │
│                                             │
│  Eng. = Engagement Rate (downloads/views)   │
│  [View Full List →]                         │
└─────────────────────────────────────────────┘
```

### Tab 2: Methodology Analysis

**1. Research Method Distribution (Pie Chart)**
```
┌─────────────────────────────────────────────┐
│  Research Methodology Distribution          │
├─────────────────────────────────────────────┤
│                                             │
│           ╱────────╲                        │
│         ╱  Quant    ╲                       │
│        │   35%       │                      │
│        │     ╱───╲   │                      │
│         ╲  ╱ Exp ╲ ╱                        │
│          ╲│ 25% │╱                          │
│           ╲─────╱                           │
│            Qual                             │
│            20%                              │
│                                             │
│  Legend:                                    │
│  • Experimental      25% (308 theses)       │
│  • Qualitative       20% (247 theses)       │
│  • Quantitative      35% (432 theses)       │
│  • Mixed Method      15% (185 theses)       │
│  • Secondary Res.     3% (37 theses)        │
│  • Other              2% (25 theses)        │
│                                             │
│  [Export Data]                              │
│                                             │
└─────────────────────────────────────────────┘
```

**2. Methodology Evolution (Line Chart)**
```
┌─────────────────────────────────────────────┐
│  Methodology Trends Over Time               │
├─────────────────────────────────────────────┤
│                                             │
│  Filter Year Range: [2020] to [2024]       │
│                                             │
│  100│                                       │
│   80│     ────── Quantitative               │
│   60│  ╱╲╱╲  ── Experimental                │
│   40│ ╱    ╲── Qualitative                  │
│   20│╱      ╲─ Mixed                        │
│    0└──────────────────────────────────     │
│      2020   2021   2022   2023   2024       │
│                                             │
│  ℹ Insights:                                │
│  • Quantitative methods dominate            │
│  • Experimental research growing (+12%)     │
│  • Mixed methods gaining popularity         │
│                                             │
│  [Toggle Methods] [Reset View]              │
│                                             │
└─────────────────────────────────────────────┘
```

**3. Method by Department**
```
┌─────────────────────────────────────────────┐
│  Preferred Methods by Department            │
├─────────────────────────────────────────────┤
│                                             │
│  Department Filter: [All ▼]                 │
│                                             │
│  Teknik Informatika                         │
│    Experimental    ██████████ 45%           │
│    Quantitative    ████████   35%           │
│    Qualitative     ████       20%           │
│                                             │
│  Manajemen                                  │
│    Quantitative    ███████████ 55%          │
│    Qualitative     ████████   40%           │
│    Mixed Method    █          5%            │
│                                             │
│  [View All Departments]                     │
│                                             │
└─────────────────────────────────────────────┘
```

### Tab 3: Keywords Analysis

**1. Popular Keywords Word Cloud**
```
┌─────────────────────────────────────────────┐
│  🔤 Popular Keywords                        │
├─────────────────────────────────────────────┤
│                                             │
│  Language: [🇮🇩 Indonesia] [🇬🇧 English]    │
│  Frequency: [Min: 5] ──────●──── [Max: 100]│
│                                             │
│  ┌──────────────────────────────────────┐  │
│  │                                      │  │
│  │    MACHINE                           │  │
│  │  LEARNING      deep                  │  │
│  │        classification  CNN           │  │
│  │  neural network    ALGORITHM         │  │
│  │     dataset  OPTIMIZATION            │  │
│  │  image    MODEL    prediction        │  │
│  │     ANALYSIS    training             │  │
│  │                                      │  │
│  └──────────────────────────────────────┘  │
│                                             │
│  Size indicates frequency                   │
│  Click keyword to search theses             │
│                                             │
│  Top 10 Keywords:                           │
│  1. machine learning (125)                  │
│  2. deep learning (98)                      │
│  3. classification (87)                     │
│  4. neural network (76)                     │
│  5. CNN (65)                                │
│  [... more]                                 │
│                                             │
│  [Export List] [Reset Filters]              │
│                                             │
└─────────────────────────────────────────────┘
```

**2. Keyword Trends Over Time**
```
┌─────────────────────────────────────────────┐
│  📈 Keyword Trends                          │
├─────────────────────────────────────────────┤
│                                             │
│  Select Keywords (max 5):                   │
│  ☑ machine learning                         │
│  ☑ deep learning                            │
│  ☑ IoT                                      │
│  ☐ blockchain                               │
│  ☐ cloud computing                          │
│                                             │
│  Year Range: [2020] to [2024]              │
│                                             │
│   50│                    ╱machine learning  │
│   40│              ╱╲  ╱                    │
│   30│        ╱╲  ╱  ╲╱  deep learning      │
│   20│    ╱╲╱  ╲╱                            │
│   10│  ╱                  IoT               │
│    0└──────────────────────────────────     │
│      2020   2021   2022   2023   2024       │
│                                             │
│  ℹ Insights:                                │
│  • "machine learning" consistently popular  │
│  • "deep learning" trending up (+45%)       │
│  • "IoT" emerging trend                     │
│                                             │
└─────────────────────────────────────────────┘
```

**3. Keyword Growth Velocity**
```
┌─────────────────────────────────────────────┐
│  🚀 Keyword Growth Velocity Analysis        │
├─────────────────────────────────────────────┤
│                                             │
│  ┌─ Emerging Keywords ─────────────────┐   │
│  │ 🔼 RISING FAST                       │   │
│  │  • artificial intelligence  (+156%)  │   │
│  │  • blockchain               (+134%)  │   │
│  │  • edge computing           (+98%)   │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  ┌─ Stable Keywords ───────────────────┐   │
│  │ ➡ STEADY                             │   │
│  │  • machine learning         (+12%)   │   │
│  │  • data mining              (+8%)    │   │
│  │  • classification           (+5%)    │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  ┌─ Declining Keywords ────────────────┐   │
│  │ 🔽 DECLINING                         │   │
│  │  • expert system            (-23%)   │   │
│  │  • waterfall method         (-45%)   │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  Statistical Metrics:                       │
│  • Growth calculated using linear regr.     │
│  • Min sample size: 5 theses                │
│  • Time window: Last 3 years                │
│                                             │
│  [View Details] [Export Report]             │
│                                             │
└─────────────────────────────────────────────┘
```

**4. Related Keywords Network**
```
┌─────────────────────────────────────────────┐
│  🔗 Related Keywords                        │
├─────────────────────────────────────────────┤
│                                             │
│  Select base keyword:                       │
│  [machine learning ▼]                       │
│                                             │
│  Keywords frequently used together:         │
│                                             │
│  ┌──────────────────────────────────────┐  │
│  │          machine learning            │  │
│  │               │                      │  │
│  │       ┌───────┼───────┐             │  │
│  │       │       │       │             │  │
│  │   deep   classification  neural     │  │
│  │  learning              network      │  │
│  │               │                      │  │
│  │         ┌─────┴─────┐               │  │
│  │         │           │               │  │
│  │        CNN      algorithm           │  │
│  │                                      │  │
│  └──────────────────────────────────────┘  │
│                                             │
│  Co-occurrence Statistics:                  │
│  • deep learning        (78% together)      │
│  • classification       (65% together)      │
│  • neural network       (62% together)      │
│  • CNN                  (54% together)      │
│  • algorithm            (48% together)      │
│                                             │
│  💡 Smart Recommendation:                   │
│  Authors using "machine learning" often     │
│  also tag: "deep learning", "CNN"           │
│                                             │
└─────────────────────────────────────────────┘
```

### Tab 4: Trends & Insights

**AI-Generated Insights**

```
┌─────────────────────────────────────────────┐
│  🤖 Intelligent Insights                    │
├─────────────────────────────────────────────┤
│                                             │
│  📊 Publication Trends:                     │
│  ✓ Publications increased 23% in 2024       │
│  ✓ Fakultas Teknik most productive          │
│  ✓ Average thesis views: 37/thesis          │
│                                             │
│  🔬 Research Focus:                         │
│  ✓ 68% of theses use quantitative methods   │
│  ✓ "Machine learning" most popular topic    │
│  ✓ Emerging interest in AI & blockchain     │
│                                             │
│  📈 Engagement Metrics:                     │
│  ✓ Download rate: 27% (industry avg: 20%)  │
│  ✓ Peak activity: Nov-Dec (graduation)      │
│  ✓ Most active department: Tek. Informatika │
│                                             │
│  🎯 Recommendations:                        │
│  • Focus on trending topics for citations   │
│  • Consider interdisciplinary research      │
│  • Promote underutilized collections        │
│                                             │
└─────────────────────────────────────────────┘
```

---

## Admin Statistics Dashboard

### Additional Admin Features

**URL:** `/admin/statistics`

**Extra Features untuk Admin:**

**1. Advanced Filters**
```
┌─────────────────────────────────────────────┐
│  Admin Filters                              │
├─────────────────────────────────────────────┤
│                                             │
│  Date Range: [Custom ▼]                     │
│  From: [📅 01/01/2024]                      │
│  To:   [📅 31/12/2024]                      │
│                                             │
│  Status: [All ▼]                            │
│  ├─ All                                     │
│  ├─ APPROVED only                           │
│  └─ DRAFT only                              │
│                                             │
│  Access Level: [All ▼]                      │
│  ├─ All                                     │
│  ├─ PUBLIC                                  │
│  ├─ EMBARGOED                               │
│  └─ RESTRICTED                              │
│                                             │
│  [Apply Filters] [Reset]                    │
│                                             │
└─────────────────────────────────────────────┘
```

**2. Detailed Analytics**
```
┌─────────────────────────────────────────────┐
│  Detailed Metrics                           │
├─────────────────────────────────────────────┤
│                                             │
│  User Behavior:                             │
│  • Avg session duration: 4m 32s             │
│  • Pages per session: 3.2                   │
│  • Bounce rate: 42%                         │
│                                             │
│  Top Referrers:                             │
│  1. Google Search       (45%)               │
│  2. Direct              (32%)               │
│  3. Scholar.google.com  (12%)               │
│  4. Facebook            (8%)                │
│  5. Other               (3%)                │
│                                             │
│  Geographic Distribution:                   │
│  • Indonesia            (78%)               │
│  • Malaysia             (8%)                │
│  • Singapore            (5%)                │
│  • Other                (9%)                │
│                                             │
└─────────────────────────────────────────────┘
```

**3. Export Options**
```
┌─────────────────────────────────────────────┐
│  Export Statistics                          │
├─────────────────────────────────────────────┤
│                                             │
│  Format: [▼ Excel (XLSX)]                  │
│          ├─ Excel (XLSX)                    │
│          ├─ CSV                             │
│          ├─ JSON                            │
│          └─ PDF Report                      │
│                                             │
│  Include:                                   │
│  ☑ Summary statistics                       │
│  ☑ Thesis list with metrics                │
│  ☑ Charts (as images)                       │
│  ☑ Trends analysis                          │
│  ☑ Keyword analysis                         │
│                                             │
│  [Download Report]                          │
│                                             │
└─────────────────────────────────────────────┘
```

---

## Interactive Features

### Clickable Elements

**1. Click Chart Bars:**
- Klik bar di chart → drill down ke detail
- Misal: Klik "Fakultas Teknik" → lihat list thesis

**2. Click Keywords:**
- Klik keyword tag → search theses
- Lihat semua thesis dengan keyword tersebut

**3. Click Author/Advisor:**
- Klik nama → search karya mereka
- Lihat collaboration network

**4. Hover Tooltips:**
- Hover chart → lihat detail value
- Hover keyword → lihat frequency

### Real-time Updates

**Auto-refresh:**
- Statistics update setiap 10 menit (cache TTL)
- Manual refresh: klik **[Refresh Data]**

**Live indicators:**
```
Last updated: 2 minutes ago
Next update in: 8 minutes
[🔄 Refresh Now]
```

---

## Privacy & Compliance

### Anonymized Tracking

**Data yang TIDAK disimpan:**
- ❌ IP address (disimpan sebagai hash dengan salt)
- ❌ User identity
- ❌ Personal information
- ❌ Tracking cookies

**Data yang disimpan:**
- ✅ View counts (aggregated)
- ✅ Download counts (aggregated)
- ✅ IP hash (untuk prevent double counting)
- ✅ Access timestamp
- ✅ User agent (untuk device stats)

**GDPR Compliant:**
- No PII storage
- Anonymized statistics
- No cross-site tracking
- Data retention policy (90 days for logs)

---

## Troubleshooting

### Problem: Statistics tidak update

**Penyebab:**
- Cache belum expired
- Cron job tidak jalan

**Solusi:**
```bash
# Clear cache manual
curl -X POST /admin/cache/clear

# Check if Redis running
redis-cli ping

# Restart server
npm run restart
```

### Problem: Chart tidak render

**Penyebab:**
- JavaScript error
- Chart.js library failed to load
- Data format error

**Solusi:**
- Check browser console
- Clear browser cache
- Update Chart.js version
- Check data API response

---

## Best Practices

### Monitoring Schedule

**Daily:**
- Quick check overview stats
- Monitor anomalies

**Weekly:**
- Review top theses
- Check keyword trends
- Identify popular topics

**Monthly:**
- Generate full report
- Analyze trends
- Share with stakeholders

**Quarterly:**
- Strategic review
- Compare with goals
- Plan improvements

### Using Insights

**For Researchers:**
- Identify trending topics
- Find research gaps
- Discover collaboration opportunities

**For Administrators:**
- Resource allocation
- Collection development
- Marketing strategy

**For Institutions:**
- Demonstrate impact
- Strategic planning
- Funding proposals

---

## Related Documentation

- [Thesis Upload](./thesis-upload.md)
- [Search & Browse](./public-search-browse.md)
- [Cache Management](./cache-management.md)

---

**Last Updated:** November 2025
**Applies to Version:** 1.0+
