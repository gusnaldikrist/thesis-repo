import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { isBot, isPrefetch, isDuplicate, logView, logFileView, logDownload, logMetadataExport } from '../../src/services/statsService.js';
import prisma from '../../src/config/database.js';
import cacheService from '../../src/services/cacheService.js';

describe('Stats Bot Filter & Cooldown Suite (Tahap 1, 2, & 3)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await cacheService.resetCache();
    if (typeof prisma.$transaction === 'function') {
      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback) => callback(prisma));
    }
  });

  describe('1. isBot(userAgent) Detection (Tahap 1)', () => {
    it('should detect major AI and crawler bot User-Agents', () => {
      const knownBots = [
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); ChatGPT-User/1.0',
        'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Google-Extended',
        'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
        'ClaudeBot/1.0; +claudebot@anthropic.com',
        'claude-web/1.0',
        'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)',
        'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
        'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)',
        'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
        'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
        'DotBot/1.2; +https://opensiteexplorer.org/dotbot',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1)'
      ];

      knownBots.forEach((ua) => {
        expect(isBot(ua)).toBe(true);
      });
    });

    it('should return false for genuine human browser User-Agents', () => {
      const humanBrowsers = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:122.0) Gecko/20100101 Firefox/122.0',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
        'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36'
      ];

      humanBrowsers.forEach((ua) => {
        expect(isBot(ua)).toBe(false);
      });
    });

    it('should return false for invalid or missing User-Agents', () => {
      expect(isBot(null)).toBe(false);
      expect(isBot(undefined)).toBe(false);
      expect(isBot('')).toBe(false);
      expect(isBot(12345)).toBe(false);
    });
  });

  describe('2. isPrefetch(req) Detection (Tahap 1)', () => {
    it('should identify Sec-Purpose and Purpose prefetch headers', () => {
      const mockReqSecPurpose = {
        get: (header) => (header.toLowerCase() === 'sec-purpose' ? 'prefetch' : null)
      };
      const mockReqPurpose = {
        get: (header) => (header.toLowerCase() === 'purpose' ? 'prefetch' : null)
      };
      const mockReqPreview = {
        get: (header) => (header.toLowerCase() === 'sec-purpose' ? 'preview' : null)
      };
      const mockReqNormal = {
        get: () => null
      };

      expect(isPrefetch(mockReqSecPurpose)).toBe(true);
      expect(isPrefetch(mockReqPurpose)).toBe(true);
      expect(isPrefetch(mockReqPreview)).toBe(true);
      expect(isPrefetch(mockReqNormal)).toBe(false);
      expect(isPrefetch(null)).toBe(false);
    });
  });

  describe('3. Bot and Prefetch Short-Circuiting in Log Methods (Tahap 1)', () => {
    it('logView should return null immediately and perform 0 DB operations when called with a bot User-Agent', async () => {
      const updateSpy = jest.spyOn(prisma.thesis, 'update');
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create');

      const botReq = {
        ip: '1.2.3.4',
        get: (header) => (header.toLowerCase() === 'user-agent' ? 'GPTBot/1.2' : null)
      };

      const result = await logView(1, botReq);
      expect(result).toBeNull();
      expect(updateSpy).not.toHaveBeenCalled();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('logView should return null when called with a prefetch request', async () => {
      const updateSpy = jest.spyOn(prisma.thesis, 'update');
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create');

      const prefetchReq = {
        ip: '1.2.3.4',
        get: (header) => {
          if (header.toLowerCase() === 'user-agent') return 'Mozilla/5.0 Chrome/120.0';
          if (header.toLowerCase() === 'sec-purpose') return 'prefetch';
          return null;
        }
      };

      const result = await logView(1, prefetchReq);
      expect(result).toBeNull();
      expect(updateSpy).not.toHaveBeenCalled();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('logFileView should return null when called with a bot User-Agent', async () => {
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create');

      const botReq = {
        ip: '1.2.3.4',
        get: (header) => (header.toLowerCase() === 'user-agent' ? 'Googlebot/2.1' : null)
      };

      const result = await logFileView(1, 10, botReq);
      expect(result).toBeNull();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('logDownload should return null when called with a bot User-Agent', async () => {
      const updateThesisSpy = jest.spyOn(prisma.thesis, 'update');
      const updateFileSpy = jest.spyOn(prisma.thesisFile, 'update');
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create');

      const botReq = {
        ip: '1.2.3.4',
        get: (header) => (header.toLowerCase() === 'user-agent' ? 'ClaudeBot/1.0' : null)
      };

      const result = await logDownload(1, 10, botReq);
      expect(result).toBeNull();
      expect(updateThesisSpy).not.toHaveBeenCalled();
      expect(updateFileSpy).not.toHaveBeenCalled();
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('logMetadataExport should return null when called with a bot User-Agent', async () => {
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create');

      const botReq = {
        ip: '1.2.3.4',
        get: (header) => (header.toLowerCase() === 'user-agent' ? 'AhrefsBot/7.0' : null)
      };

      const result = await logMetadataExport(1, botReq);
      expect(result).toBeNull();
      expect(createSpy).not.toHaveBeenCalled();
    });
  });

  describe('4. IP Cooldown Window Deduplication (Tahap 2)', () => {
    it('isDuplicate should return false on first hit and true on subsequent hits within cooldown TTL', async () => {
      const isFirst = await isDuplicate('hash123', 99, 'VIEW');
      expect(isFirst).toBe(false);

      const isSecond = await isDuplicate('hash123', 99, 'VIEW');
      expect(isSecond).toBe(true);

      // Different entityKey or eventType should not collide
      const isOtherThesis = await isDuplicate('hash123', 100, 'VIEW');
      expect(isOtherThesis).toBe(false);

      const isOtherEvent = await isDuplicate('hash123', 99, 'DOWNLOAD');
      expect(isOtherEvent).toBe(false);

      // Missing ipHash returns false safely
      expect(await isDuplicate(null, 99, 'VIEW')).toBe(false);
      expect(await isDuplicate(undefined, 99, 'VIEW')).toBe(false);
    });

    it('logView should increment counter on first hit and short-circuit without DB calls on duplicate hit', async () => {
      const humanReq = {
        ip: '192.168.1.50',
        get: (header) => {
          if (header.toLowerCase() === 'user-agent') return 'Mozilla/5.0 Chrome/120.0';
          return null;
        }
      };

      const updateSpy = jest.spyOn(prisma.thesis, 'update').mockResolvedValue({ viewCount: 10 });
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create').mockResolvedValue({});

      // First hit: increments counter and logs event
      const firstResult = await logView(999, humanReq);
      expect(firstResult).toBe(10);
      expect(updateSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledTimes(1);

      // Second hit within cooldown: short-circuits, zero DB calls
      const secondResult = await logView(999, humanReq);
      expect(secondResult).toBeNull();
      expect(updateSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('logDownload should increment on first hit and short-circuit on duplicate hit within cooldown', async () => {
      const humanReq = {
        ip: '192.168.1.50',
        get: (header) => {
          if (header.toLowerCase() === 'user-agent') return 'Mozilla/5.0 Chrome/120.0';
          return null;
        }
      };

      const updateThesisSpy = jest.spyOn(prisma.thesis, 'update').mockResolvedValue({ downloadCount: 5 });
      const updateFileSpy = jest.spyOn(prisma.thesisFile, 'update').mockResolvedValue({ downloadCount: 5 });
      const createSpy = jest.spyOn(prisma.statisticsLog, 'create').mockResolvedValue({});

      // First download: increments both
      const firstResult = await logDownload(999, 10, humanReq);
      expect(firstResult).toEqual({ thesisDownloadCount: 5, fileDownloadCount: 5 });
      expect(updateThesisSpy).toHaveBeenCalledTimes(1);
      expect(updateFileSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledTimes(1);

      // Second download of the same file within cooldown: short-circuits
      const secondResult = await logDownload(999, 10, humanReq);
      expect(secondResult).toBeNull();
      expect(updateThesisSpy).toHaveBeenCalledTimes(1);
      expect(updateFileSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('logFileView and logMetadataExport should short-circuit on duplicate hit within cooldown', async () => {
      const humanReq = {
        ip: '192.168.1.50',
        get: (header) => {
          if (header.toLowerCase() === 'user-agent') return 'Mozilla/5.0 Chrome/120.0';
          return null;
        }
      };

      const createSpy = jest.spyOn(prisma.statisticsLog, 'create').mockResolvedValue({});

      // logFileView first hit
      const firstFileView = await logFileView(999, 10, humanReq);
      expect(firstFileView).not.toBeNull();
      expect(createSpy).toHaveBeenCalledTimes(1);

      // logFileView duplicate hit
      const secondFileView = await logFileView(999, 10, humanReq);
      expect(secondFileView).toBeNull();
      expect(createSpy).toHaveBeenCalledTimes(1);

      // logMetadataExport first hit
      const firstExport = await logMetadataExport(999, humanReq);
      expect(firstExport).not.toBeNull();
      expect(createSpy).toHaveBeenCalledTimes(2);

      // logMetadataExport duplicate hit
      const secondExport = await logMetadataExport(999, humanReq);
      expect(secondExport).toBeNull();
      expect(createSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('5. UI Label & Design Conformance (Tahap 3)', () => {
    it('should have title tooltip and remove trailing "kali" from downloads metric', () => {
      const detailViewPath = path.resolve(process.cwd(), 'views/public/thesis-detail.ejs');
      const content = fs.readFileSync(detailViewPath, 'utf-8');

      expect(content).toContain('title="Total unduhan seluruh berkas skripsi ini"');
      expect(content).toContain("t('thesis.detail.metadata.downloads', 'Unduhan Berkas')");
      // Ensure download count does not have "kali" suffix directly following it
      expect(content).not.toMatch(/downloadCount\.toLocaleString[\s\S]*?<span[^>]*>kali<\/span>/);
    });

    it('should have localized translations for downloads label in id.json and en.json', () => {
      const idLocale = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/locales/id.json'), 'utf-8'));
      const enLocale = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'src/locales/en.json'), 'utf-8'));

      expect(idLocale.thesis?.detail?.metadata?.downloads).toBe('Unduhan Berkas');
      expect(enLocale.thesis?.detail?.metadata?.downloads).toBe('File Downloads');
    });
  });
});
