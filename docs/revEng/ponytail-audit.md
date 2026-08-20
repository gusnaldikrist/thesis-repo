# Ponytail Audit — SUAKA (thesis-repo)

> Whole-repo audit for over-engineering, dead code, speculative abstractions, and hand-rolled standard library.
> Ranked biggest cut first. Format: `<tag> <what to cut>. <replacement>. [path]`

---

## Ranked Findings

1. `delete: 10 custom test harness scripts (~2,200 lines) and 9 committed report JSON files. Jest in __tests__/, 0 custom harness scripts. [scripts/]`
2. `delete: 825-line orphan review queue controller from defunct review workflow. Nothing replaces it. [src/controllers/reviewController.js]`
3. `delete: 450 lines of psql/docker subprocess spawning, stdout stream parsing, and duplicate dump validation. prisma.$queryRaw, ~15 lines. [src/services/restore/databaseRestore.js]`
4. `delete: 18 stub modules (~350 lines) for offline sandbox mode. npm install dependencies directly. [src/utils/stubs/]`
5. `yagni: 3 separate system settings services (~480 lines total) duplicating cache and manual upsert loops. 1 generic systemSettingsService.js with prisma.systemSetting.upsert, ~40 lines (-340 lines). [src/services/aboutService.js, src/services/brandingService.js, src/services/contactService.js]`
6. `yagni: 280 lines of manual in-memory multi-cache maps and try-catch offline sandbox fallbacks. cacheService.js and global Express error handler. [src/controllers/publicController.js]`
7. `shrink: 240 lines of deprecated csurf comments, defensive helmet/compression/cookieParser null checks, and stub i18n wrappers. Standard app.use(middleware()) imports and direct req.__ calls. [src/app.js]`
8. `delete: 200 lines of CLI subprocess execution for database size and 4 dynamic checksum imports. prisma.$queryRaw and 1 shared checksum util. [src/services/backup/databaseBackup.js, src/services/backup/backupService.js]`
9. `shrink: 170 lines of imperative manual form validation and 18-field manual object sanitizers. z.object({...}).safeParse() with Zod and Object.fromEntries. [src/controllers/adminThesisController.js]`
10. `delete: 149-line unused Joi thesis submission schema and validation middleware. Nothing replaces it (Zod used elsewhere). [src/utils/validators.js]`
11. `delete: 95 lines of Shannon entropy heuristic buffer calculation and hardcoded /tmp roundtrip test function. Metadata encrypted:true flag and util.promisify(crypto.pbkdf2). [src/services/backup/encryption.js]`
12. `shrink: 80 lines of manual SQL AND template join loops, dialect string checks, and dynamic stub Prisma imports. Prisma.join(conditions, ' AND ') and top-level import { Prisma }. [src/controllers/searchController.js]`
13. `native: 80 lines of in-memory full table scanning for keyword counting, repetitive bucket builders, and 7-tier IP fallback chains. SQL aggregation, Object.fromEntries, and req.ip. [src/services/publicStatsService.js, src/services/statsService.js]`
14. `yagni: 54-line custom RedisSessionStore class implementing express-session Store. connect-redis, 2 lines. [src/config/session.js]`
15. `shrink: 60 lines of defensive typeof res.renderWithLayout === 'function' ternary checks across 20+ controllers. Direct res.renderWithLayout(...) calls. [src/controllers/*.js]`
16. `shrink: 50 lines of duplicate setFlash / applyFlash helpers across 10 controllers. Single 3-line req.flash middleware. [src/controllers/*.js]`
17. `delete: 55 lines of dynamic module fallback loaders and express wrapper re-exports. ES import statements. [src/utils/moduleLoader.js, src/utils/http.js]`
18. `shrink: 45 lines of 35-line manual email regex loop and 6-item weak password blocklist. z.string().email() and password rules. [src/utils/inputSanitizer.js]`
19. `delete: 45 lines of unused @prisma/instrumentation import, dynamic stub loaders, and 5 verbose console.logs per session deserialization. Static imports and standard logger. [src/config/database.js, src/config/passport.js, src/config/backup.js]`
20. `shrink: 40 lines of duplicate slugify/generateSlug/createSlug implementations across 6 files. Single shared slugify() util in inputSanitizer.js. [src/services/bibtexExporter.js, src/controllers/publicThesisController.js, src/controllers/submissionController.js, src/controllers/facultyController.js, src/controllers/departmentController.js, src/controllers/adminServiceController.js]`
21. `shrink: 40 lines of duplicate while(true) sequential findFirst loops for unique code/slug generation. Single unique constraint or nanoid fallback. [src/controllers/facultyController.js, src/controllers/departmentController.js, src/controllers/adminServiceController.js]`
22. `delete: 30 lines of redundant requireAny alias and verbose auth request console.log statements. requireAdmin and standard logger. [src/middleware/role.js]`
23. `delete: 30 lines of getClient() wrappers, redundant findUnique queries after update, and custom toDate cron wrappers. prisma directly, prisma update return value, and native Date. [src/services/embargoService.js, src/jobs/embargoJob.js]`
24. `delete: 19 lines across 2 single-purpose wrapper files (redirect-only router and dead count middleware). Inlined 1-line route and removed middleware. [src/routes/dashboard.js, src/middleware/adminContext.js]`
25. `delete: 12-line separate file for a single counter integer. Inline into consumer or 1-line export. [src/services/methodCacheVersion.js]`
26. `delete: 4 unneeded package dependencies. node-schedule (0 usages), csurf (deprecated), joi (unused), @prisma/instrumentation (unused). [package.json]`

---

## Scoreboard

| Metric | Reduction |
|---|---|
| Dead code / orphan files | -3,350 lines (scripts, reviewController, stubs, validators, wrappers) |
| Hand-rolled stdlib / CLI subprocess bloat | -745 lines (databaseRestore, databaseBackup, encryption, searchController) |
| Speculative abstractions / YAGNI | -734 lines (3 setting services, dual in-memory caches, session store, moduleLoader) |
| Boilerplate / duplication shrink | -705 lines (thesis validation, flash, slugify, renderWithLayout, sanitizers) |
| Unused dependencies | -4 deps (`node-schedule`, `csurf`, `joi`, `@prisma/instrumentation`) |

**net: -5534 lines, -4 deps possible.**
