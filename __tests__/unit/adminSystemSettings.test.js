import { jest } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { isSafeArchivePath } from '../../src/services/restore/fileRestore.js';
import * as settingsController from '../../src/controllers/settingsController.js';
import { listBackups } from '../../src/controllers/backupController.js';
import prisma from '../../src/config/database.js';

describe('Admin Fase 7: System Tools & Settings (Backup, Restore, Settings & Security)', () => {
  const viewsToCheck = [
    'views/admin/backups/index.ejs',
    'views/admin/backups/create.ejs',
    'views/admin/backups/show.ejs',
    'views/admin/backups/restore.ejs',
    'views/admin/backups/restore-from-file.ejs',
    'views/admin/restores/index.ejs',
    'views/admin/restores/show.ejs',
    'views/admin/settings/index.ejs',
  ];

  describe('1. Template Conformance & Ponytail Aesthetics', () => {
    test('All Fase 7 views must NOT contain inline <style> tags', () => {
      for (const relPath of viewsToCheck) {
        const fullPath = path.resolve(relPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        expect(content).not.toMatch(/<style[^>]*>/i);
      }
    });

    test('All Fase 7 views must NOT contain forbidden background gradients', () => {
      for (const relPath of viewsToCheck) {
        const fullPath = path.resolve(relPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        expect(content).not.toMatch(/bg-gradient-/i);
      }
    });

    test('views/admin/settings/index.ejs conforms to canonical geometry (no rounded-3xl or rounded-2xl)', () => {
      const fullPath = path.resolve('views/admin/settings/index.ejs');
      const content = fs.readFileSync(fullPath, 'utf8');
      expect(content).not.toMatch(/rounded-3xl/i);
      expect(content).not.toMatch(/rounded-2xl/i);
    });

    test('Primary action buttons must use bg-indigo-600 rather than non-standard bg-indigo-500', () => {
      for (const relPath of viewsToCheck) {
        const fullPath = path.resolve(relPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        expect(content).not.toMatch(/class="[^"]*\bbg-indigo-500\b[^"]*"/);
      }
    });

    test('Numeric, timestamps, and size data must include tabular-nums for vertical alignment', () => {
      const backupsShow = fs.readFileSync(path.resolve('views/admin/backups/show.ejs'), 'utf8');
      expect(backupsShow).toMatch(/tabular-nums/);

      const restoresIndex = fs.readFileSync(path.resolve('views/admin/restores/index.ejs'), 'utf8');
      expect(restoresIndex).toMatch(/tabular-nums/);

      const settingsIndex = fs.readFileSync(path.resolve('views/admin/settings/index.ejs'), 'utf8');
      expect(settingsIndex).toMatch(/tabular-nums/);
    });

    test('views/admin/backups/index.ejs implements compact filter toolbar without bloated vertical grid', () => {
      const backupsIndex = fs.readFileSync(path.resolve('views/admin/backups/index.ejs'), 'utf8');
      expect(backupsIndex).not.toMatch(/md:grid-cols-4/);
      expect(backupsIndex).toMatch(/px-4\s+py-3/);
      expect(backupsIndex).toMatch(/aria-label=".*(?:filterByType|Filter by type).*"/i);
      expect(backupsIndex).toMatch(/aria-label=".*(?:filterByStatus|Filter by status).*"/i);
      expect(backupsIndex).toMatch(/(?:reset|Reset)/);
    });

    test('views/admin/restores/index.ejs implements compact filter toolbar without bloated vertical grid', () => {
      const restoresIndex = fs.readFileSync(path.resolve('views/admin/restores/index.ejs'), 'utf8');
      expect(restoresIndex).not.toMatch(/<form[^>]*grid-cols-4/);
      expect(restoresIndex).toMatch(/px-4\s+py-3/);
      expect(restoresIndex).toMatch(/aria-label="Filter by status"/);
      expect(restoresIndex).toMatch(/aria-label="Filter by restore type"/);
      expect(restoresIndex).toMatch(/Reset/);
    });

    test('All Fase 7 views must have ZERO raw static SVG tags (only dynamic spinner animate-spin allowed)', () => {
      for (const relPath of viewsToCheck) {
        const fullPath = path.resolve(relPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        const svgMatches = content.match(/<svg\b[^>]*>/gi) || [];
        svgMatches.forEach((svgTag) => {
          expect(svgTag).toContain('animate-spin');
        });
      }
    });
  });

  describe('2. Anti-Zip Slip / Path Traversal Guard (fileRestore.js)', () => {
    const targetDir = path.resolve('public/uploads');

    test('Allows safe normal relative entry paths within destination', () => {
      expect(isSafeArchivePath('documents/thesis-123.pdf', targetDir)).toBe(true);
      expect(isSafeArchivePath('images/cover.png', targetDir)).toBe(true);
      expect(isSafeArchivePath('nested/sub/folder/file.txt', targetDir)).toBe(true);
      expect(isSafeArchivePath('simple.pdf', targetDir)).toBe(true);
    });

    test('Rejects directory traversal with leading or nested .. (Zip Slip attack)', () => {
      expect(isSafeArchivePath('../evil.sh', targetDir)).toBe(false);
      expect(isSafeArchivePath('../../etc/passwd', targetDir)).toBe(false);
      expect(isSafeArchivePath('../../../windows/system32/cmd.exe', targetDir)).toBe(false);
      expect(isSafeArchivePath('folder/../../malicious.js', targetDir)).toBe(false);
      expect(isSafeArchivePath('a/b/../../../secret.env', targetDir)).toBe(false);
    });

    test('Rejects absolute paths escaping destination', () => {
      expect(isSafeArchivePath('/etc/shadow', targetDir)).toBe(false);
      expect(isSafeArchivePath('/root/.bashrc', targetDir)).toBe(false);
      if (process.platform === 'win32') {
        expect(isSafeArchivePath('C:\\Windows\\System32\\cmd.exe', targetDir)).toBe(false);
        expect(isSafeArchivePath('D:/backup/dangerous.bat', targetDir)).toBe(false);
      }
    });

    test('Rejects empty or invalid non-string inputs', () => {
      expect(isSafeArchivePath('', targetDir)).toBe(false);
      expect(isSafeArchivePath(null, targetDir)).toBe(false);
      expect(isSafeArchivePath(undefined, targetDir)).toBe(false);
      expect(isSafeArchivePath(123, targetDir)).toBe(false);
      expect(isSafeArchivePath({}, targetDir)).toBe(false);
    });
  });

  describe('3. Super Admin RBAC Protection (Routes Security)', () => {
    test('Backup and restore routes are protected with requireSuperAdmin and isAuthenticated', () => {
      const backupRoutes = fs.readFileSync(path.resolve('src/routes/backup.js'), 'utf8');
      expect(backupRoutes).toMatch(/router\.use\(isAuthenticated\)/);
      expect(backupRoutes).toMatch(/router\.use\(requireSuperAdmin\)/);
    });

    test('Settings routes are strictly restricted to requireSuperAdmin', () => {
      const adminRoutes = fs.readFileSync(path.resolve('src/routes/admin.js'), 'utf8');
      expect(adminRoutes).toMatch(/router\.get\('\/admin\/settings',\s*requireSuperAdmin/);
      expect(adminRoutes).toMatch(/router\.post\('\/admin\/settings\/branding',\s*requireSuperAdmin/);
      expect(adminRoutes).toMatch(/router\.post\('\/admin\/settings\/contact',\s*requireSuperAdmin/);
      expect(adminRoutes).toMatch(/router\.post\('\/admin\/settings\/about',\s*requireSuperAdmin/);
    });
  });

  describe('4. Zero Breadcrumbs Conformance on Settings Page', () => {
    test('views/admin/settings/index.ejs must NOT contain inline breadcrumbs markup', () => {
      const fullPath = path.resolve('views/admin/settings/index.ejs');
      const content = fs.readFileSync(fullPath, 'utf8');
      expect(content).not.toMatch(/<nav[^>]*aria-label=["']Breadcrumb["']/i);
      expect(content).not.toMatch(/breadcrumbs/i);
    });

    test('settingsController.index should pass empty breadcrumbs array [] to renderWithLayout', async () => {
      const req = {
        user: { name: 'Super Admin', username: 'superadmin', role: 'SUPER_ADMIN', email: 'admin@example.com' }
      };
      const res = {
        renderWithLayout: jest.fn()
      };
      const next = jest.fn();

      jest.spyOn(prisma.systemSetting, 'findMany').mockResolvedValue([]);

      await settingsController.index(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'admin/settings/index',
        expect.objectContaining({
          breadcrumbs: []
        }),
        'layouts/admin'
      );
    });

    test('backupController.listBackups should pass empty breadcrumbs array [] to renderWithLayout', async () => {
      const req = { query: {} };
      const res = {
        renderWithLayout: jest.fn()
      };
      const next = jest.fn();

      jest.spyOn(prisma.backupHistory, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.backupHistory, 'count').mockResolvedValue(0);

      await listBackups(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'admin/backups/index',
        expect.objectContaining({
          breadcrumbs: []
        }),
        'layouts/admin'
      );
    });
  });
});

