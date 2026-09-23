import fs from 'fs';
import path from 'path';
import { describe, it, expect } from '@jest/globals';
import { thesisFormSchema } from '../../src/controllers/adminThesisController.js';

// Backlog Item #2: abstract length limit removed (DB columns are already TEXT).
describe('Unlimited abstract input (Backlog Item #2)', () => {
  const validForm = {
    title: 'Analisis Sistem Repository',
    authorName: 'Nama Penulis',
    studentId: '1234567890',
    departmentId: '1',
    keywords: 'repository, tesis',
    graduationYear: '2024',
    advisor1Id: '1'
  };

  it('accepts abstracts longer than 10,000 characters', () => {
    const result = thesisFormSchema.safeParse({
      ...validForm,
      abstractId: 'Abstrak panjang Bahasa Indonesia. '.repeat(500), // ~16,500 chars
      abstractEn: 'A very long English abstract. '.repeat(500) // ~15,000 chars
    });
    expect(result.success).toBe(true);
  });

  it('still enforces the 500-character keyword limit', () => {
    const result = thesisFormSchema.safeParse({
      ...validForm,
      abstractId: 'Abstrak valid.',
      keywords: 'kata, '.repeat(200) // > 500 chars
    });
    expect(result.success).toBe(false);
    expect(result.error.issues.some((issue) => issue.path[0] === 'keywords')).toBe(true);
  });

  it('admin thesis form has no maxlength on abstract textareas but keeps it on keywords', () => {
    const html = fs.readFileSync(path.resolve('views/admin/theses/create.ejs'), 'utf8');

    const abstractTags = html.match(/<textarea[^>]*name="abstract(?:Id|En)"[^>]*>/g) || [];
    expect(abstractTags).toHaveLength(2);
    for (const tag of abstractTags) {
      expect(tag).not.toMatch(/maxlength/);
    }

    // Keywords inputs contain EJS tags (<%= ... %>), so match by window instead of a naive tag regex.
    const keywordMatches = [...html.matchAll(/name="keywords(?:En)?"/g)];
    expect(keywordMatches.length).toBeGreaterThanOrEqual(1);
    for (const match of keywordMatches) {
      const tagStart = html.lastIndexOf('<input', match.index);
      const tagWindow = html.slice(tagStart, tagStart + 700);
      expect(tagWindow).toMatch(/maxlength="500"/);
    }
  });
});
