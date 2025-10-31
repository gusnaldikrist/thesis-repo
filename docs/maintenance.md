# Maintenance Guide

This guide lists recurring tasks and remediation steps to keep the Thesis Repository System reliable.

## Backups
- **Database:** Schedule daily `pg_dump` backups or use managed snapshots (RDS/Cloud SQL). Store off-site.
- **Uploads:** Mirror `public/uploads/theses` to object storage (S3/Cloud Storage). Automate via cron/rsync.
- **Configuration:** Version control `.env` templates (not secrets) and update `docs/deployment.md` when configuration changes.

## Database Migrations
1. For schema changes, run `npx prisma migrate dev --name <change>` locally.
2. Commit the generated SQL under `prisma/migrations`.
3. In production, execute `npx prisma migrate deploy` during deployment.
4. Verify the migration via Prisma Studio or SQL queries.

## Log Rotation
- Application logs default to `logs/error.log` and `logs/combined.log` when Winston is configured.
- Use `logrotate` (Linux) or your hosting provider’s log retention tools:
  ```
  /var/www/thesis-repo/logs/*.log {
    weekly
    rotate 12
    compress
    missingok
    notifempty
    copytruncate
  }
  ```

## Performance Monitoring
- Inspect Redis memory usage (`INFO memory`) and flush keys judiciously if caches grow large.
- Review Prisma slow query logs; optimise queries or add indexes as needed.
- Use the statistics dashboard to monitor spikes; persistent anomalies may indicate scraping or automated downloads.
- Benchmark file uploads/downloads periodically to ensure disk throughput remains healthy.

## Security Updates
- Patch the OS monthly (`apt update && apt upgrade`).
- Run `npm audit` quarterly and apply dependency updates (`npm update` / `npm install <package>@latest`).
- Rotate `SESSION_SECRET`, `STATS_SALT`, and database passwords annually or after staff turnover.
- Review admin accounts regularly; deactivate unused accounts.

## Troubleshooting Checklist
| Symptom | Action |
| --- | --- |
| Users receive CSRF errors | Confirm cookies are delivered (check proxy headers) and that forms include the CSRF partial. |
| File uploads fail | Inspect Multer errors in logs, verify disk space, and ensure the upload directory has write permissions. |
| Redis cache misses frequently | Increase TTL, review cache eviction strategy, or confirm `REDIS_URL` points to the correct instance. |
| Embargo job skipped | Check cron logs (`node-cron` console output) and ensure the job module is imported (`server.js`). |
| Statistics show 0 activity | Confirm `STATS_SALT` is set and the stats service isn’t throwing errors (see `logs/error.log`). |

## Emergency Procedures
- **Rollback:** Redeploy previous release (tagged in git) and run `npx prisma migrate reset --skip-seed` only if you need to rebuild from scratch (this wipes data—use with caution).
- **Thesis Removal:** If a thesis must be withdrawn, mark it `RESTRICTED`, optionally delete files, and document the action in change management logs.
- **Full Site Maintenance Mode:** Configure Nginx/Load Balancer to return a maintenance page while updates run. Ensure cron jobs and background workers are paused if database schema changes are ongoing.

## Contacts & Escalation
Maintain an on-call roster with:
- DevOps owner
- Database administrator
- Application maintainer
- Support/helpdesk lead

Document escalation procedures in your internal wiki and link to this file for quick reference.
