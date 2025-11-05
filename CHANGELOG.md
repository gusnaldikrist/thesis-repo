# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
### Added
- Super admin role with elevated privileges for managing administrators and restricted operations.
- Admin dashboard filters and user creation workflow updated to support super admin visibility.
- Documentation for super admin feature and role-based account management.

## [1.0.0] - 2025-11-01
### Added
- Initial public release of the Thesis Repository System.
- Student thesis submission workflow (multi-step wizard with autosave).
- Administrative dashboards for faculties, departments, lecturers, users, and review queue.
- Embargo management with scheduled auto-release job and manual overrides.
- Public discovery pages (homepage, search, browse, thesis detail) with PDF preview and RIS export.
- Statistics tracking for views, downloads, and metadata exports plus admin analytics dashboard.

### Fixed
- Hardened security posture with Helmet, CSRF protection, rate limiting, and login lockout.

### Changed
- Optimised caching and performance (Redis integration, compression, Prisma instrumentation).
