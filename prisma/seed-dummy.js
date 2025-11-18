import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();

// Lorem ipsum generator
const loremParagraphs = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
  'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.',
  'Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.',
  'Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit, sed quia non numquam eius modi tempora incidunt ut labore et dolore magnam aliquam quaerat voluptatem.',
  'At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti quos dolores et quas molestias excepturi sint occaecati cupiditate non provident.',
  'Temporibus autem quibusdam et aut officiis debitis aut rerum necessitatibus saepe eveniet ut et voluptates repudiandae sint et molestiae non recusandae.',
  'Itaque earum rerum hic tenetur a sapiente delectus, ut aut reiciendis voluptatibus maiores alias consequatur aut perferendis doloribus asperiores repellat.'
];

function generateLoremAbstract(paragraphCount = 3) {
  const selected = [];
  for (let i = 0; i < paragraphCount; i++) {
    const idx = Math.floor(Math.random() * loremParagraphs.length);
    selected.push(loremParagraphs[idx]);
  }
  return selected.join('\n\n');
}

// Extract keywords from title (simple NLP)
function extractKeywordsFromTitle(title, lang = 'id') {
  // Remove quotes and special characters
  const cleaned = title.replace(/["""():]/g, ' ').toLowerCase();

  // Stop words to filter out
  const stopWords = new Set([
    // Indonesian
    'yang', 'dan', 'di', 'dari', 'ke', 'pada', 'untuk', 'dengan', 'dalam', 'adalah',
    'ini', 'itu', 'atau', 'oleh', 'sebagai', 'karena', 'tentang', 'antara', 'sebuah',
    'suatu', 'tersebut', 'terhadap', 'setelah', 'kepada', 'akan', 'telah', 'dapat',
    // English
    'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'with',
    'to', 'for', 'of', 'as', 'by', 'that', 'this', 'from', 'are', 'was', 'were',
    // Common academic words
    'studi', 'study', 'analisis', 'analysis', 'deskriptif', 'descriptive',
    'kualitatif', 'qualitative', 'kuantitatif', 'quantitative', 'penelitian', 'research'
  ]);

  // Split and filter
  const words = cleaned.split(/\s+/)
    .filter(word => word.length > 3 && !stopWords.has(word))
    .filter((word, idx, arr) => arr.indexOf(word) === idx) // unique
    .slice(0, 6); // max 6 keywords

  return words.join(', ');
}

// Translate key terms for English keywords
function translateKeywords(keywordsId) {
  const translations = {
    'framing': 'framing',
    'media': 'media',
    'berita': 'news',
    'online': 'online',
    'sosial': 'social',
    'komunikasi': 'communication',
    'informasi': 'information',
    'digital': 'digital',
    'jurnalisme': 'journalism',
    'televisi': 'television',
    'internet': 'internet',
    'publik': 'public',
    'relations': 'relations',
    'kampanye': 'campaign',
    'politik': 'politics',
    'tradisi': 'tradition',
    'budaya': 'culture',
    'masyarakat': 'society',
    'dakwah': 'preaching',
    'film': 'film',
    'dokumenter': 'documentary',
    'youtube': 'youtube',
    'instagram': 'instagram',
    'twitter': 'twitter',
    'facebook': 'facebook',
    'whatsapp': 'whatsapp',
    'program': 'program',
    'acara': 'event',
    'pemberitaan': 'reporting',
    'wacana': 'discourse',
    'semiotika': 'semiotics',
    'dramaturgi': 'dramaturgy',
    'etnografi': 'ethnography',
    'fenomenologi': 'phenomenology',
    'branding': 'branding',
    'citra': 'image',
    'reputasi': 'reputation',
    'strategi': 'strategy',
    'pengelolaan': 'management',
    'covid': 'covid',
    'pandemi': 'pandemic',
    'pembelajaran': 'learning',
    'pendidikan': 'education',
    'mahasiswa': 'student',
    'remaja': 'teenager',
    'generasi': 'generation',
    'milenial': 'millennial',
    'pemilihan': 'election',
    'pemilu': 'election',
    'bupati': 'regent',
    'calon': 'candidate',
    'partai': 'party',
    'pencitraan': 'imaging',
    'opini': 'opinion',
    'persepsi': 'perception',
    'kepuasan': 'satisfaction',
    'efektivitas': 'effectiveness',
    'pengaruh': 'influence',
    'hubungan': 'relationship'
  };

  const words = keywordsId.split(', ');
  const translated = words.map(word => translations[word.trim()] || word);
  return translated.join(', ');
}

// Normalize name to Title Case (avoid duplicates from case differences)
function normalizeName(name) {
  if (!name) return '';

  // Trim and convert to title case
  return name.trim()
    .toLowerCase()
    .split(' ')
    .map(word => {
      if (word.length === 0) return word;
      // Handle special cases like "van", "de", "bin", etc.
      const lowerCaseWords = ['van', 'de', 'bin', 'binti', 'al'];
      if (lowerCaseWords.includes(word)) return word;

      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

// Proper CSV parser that handles quotes
function parseCSVLine(line) {
  const fields = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped quote
        currentField += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      // Field separator
      fields.push(currentField.trim());
      currentField = '';
    } else {
      currentField += char;
    }
  }

  // Add last field
  fields.push(currentField.trim());
  return fields;
}

// Parse CSV and select thesis data
function parseCSV(csvPath) {
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n');

  // Find header line (line with "Tahun,Nama Mahasiswa,...")
  let headerIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('Tahun,Nama Mahasiswa')) {
      headerIdx = i;
      break;
    }
  }

  const theses = [];
  const lecturers = new Set();

  console.log(`   Found header at line ${headerIdx + 1}`);

  // Parse data lines
  let parsedCount = 0;
  let validCount = 0;

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    parsedCount++;

    // Proper CSV parse (handle quotes)
    const parts = parseCSVLine(line);

    const year = parseInt(parts[0]);
    if (isNaN(year) || year < 2014 || year > 2024) continue;

    // Normalize advisor names to avoid case-sensitive duplicates
    const advisor1 = normalizeName(parts[8] || '');
    const advisor2 = normalizeName(parts[9] || '');

    const thesis = {
      year: year,
      studentName: parts[1]?.trim() || '',
      npm: parts[2]?.trim() || '',
      title: parts[3]?.trim() || '',
      method: parts[4]?.trim() || '',
      theory: parts[5]?.trim() || '',
      concentration: parts[6]?.trim() || '',
      advisor1: advisor1,
      advisor2: advisor2
    };

    if (thesis.title && thesis.studentName) {
      theses.push(thesis);
      validCount++;
      if (advisor1) lecturers.add(advisor1);
      if (advisor2) lecturers.add(advisor2);
    }
  }

  console.log(`   Parsed ${parsedCount} lines, found ${validCount} valid theses (2014-2024)`);

  return { theses, lecturers: Array.from(lecturers) };
}

// Select 10 theses per year with spread across methods & departments
function selectThesesPerYear(theses) {
  const byYear = {};

  // Group by year
  theses.forEach(t => {
    if (!byYear[t.year]) byYear[t.year] = [];
    byYear[t.year].push(t);
  });

  const selected = [];

  // For each year from 2014 to 2024
  for (let year = 2014; year <= 2024; year++) {
    const yearTheses = byYear[year] || [];
    if (yearTheses.length === 0) continue;

    // Separate by method
    const qualitative = yearTheses.filter(t => t.method === 'Kualitatif');
    const quantitative = yearTheses.filter(t => t.method === 'Kuantitatif');
    const mixMethod = yearTheses.filter(t => t.method === 'Mix-method');

    // Separate by concentration
    const pr = yearTheses.filter(t => t.concentration === 'Public Relation');
    const journalism = yearTheses.filter(t => t.concentration === 'Jurnalistik');

    // Target distribution: 7 qualitative, 2 quantitative, 1 mix-method
    // And 5 PR, 5 Journalism
    const targets = [
      { pool: qualitative.filter(t => t.concentration === 'Public Relation'), count: 3 },
      { pool: qualitative.filter(t => t.concentration === 'Jurnalistik'), count: 4 },
      { pool: quantitative.filter(t => t.concentration === 'Public Relation'), count: 1 },
      { pool: quantitative.filter(t => t.concentration === 'Jurnalistik'), count: 1 },
      { pool: mixMethod, count: 1 }
    ];

    // Select from each pool
    const yearSelected = [];
    targets.forEach(({ pool, count }) => {
      if (pool.length > 0) {
        // Shuffle and take count
        const shuffled = pool.sort(() => Math.random() - 0.5);
        yearSelected.push(...shuffled.slice(0, Math.min(count, pool.length)));
      }
    });

    // If we don't have 10 yet, fill with random from remaining
    if (yearSelected.length < 10) {
      const remaining = yearTheses.filter(t => !yearSelected.includes(t));
      const shuffled = remaining.sort(() => Math.random() - 0.5);
      yearSelected.push(...shuffled.slice(0, 10 - yearSelected.length));
    }

    selected.push(...yearSelected.slice(0, 10)); // Max 10
  }

  return selected;
}

// Map research method
function mapResearchMethod(method) {
  if (method === 'Kualitatif') return 'QUALITATIVE';
  if (method === 'Kuantitatif') return 'QUANTITATIVE';
  if (method === 'Mix-method') return 'MIX_METHOD';
  return 'QUALITATIVE'; // default
}

// Generate random embargo settings
function generateEmbargoSettings() {
  const random = Math.random();

  // 60% PUBLIC (no embargo)
  if (random < 0.6) {
    return {
      accessLevel: 'PUBLIC',
      embargoUntil: null,
      embargoReason: null
    };
  }

  // 30% EMBARGOED (with embargo date)
  if (random < 0.9) {
    // Random embargo duration: 6-24 months from now
    const monthsToAdd = Math.floor(Math.random() * 18) + 6; // 6-24 months
    const embargoDate = new Date();
    embargoDate.setMonth(embargoDate.getMonth() + monthsToAdd);

    const reasons = [
      'Permintaan penulis untuk perlindungan data sensitif',
      'Mengandung data penelitian yang akan dipublikasikan di jurnal',
      'Berisi informasi yang belum dipatenkan',
      'Perlindungan privasi responden penelitian',
      'Menunggu publikasi hasil penelitian di konferensi internasional',
      'Data penelitian masih dalam tahap analisis lanjutan'
    ];

    return {
      accessLevel: 'EMBARGOED',
      embargoUntil: embargoDate,
      embargoReason: reasons[Math.floor(Math.random() * reasons.length)]
    };
  }

  // 10% RESTRICTED (limited access)
  return {
    accessLevel: 'RESTRICTED',
    embargoUntil: null,
    embargoReason: 'Akses terbatas berdasarkan kebijakan institusi'
  };
}

async function main() {
  console.log('🌱 Starting seed process...\n');

  // Parse CSV
  console.log('📄 Parsing CSV data...');
  const csvPath = path.join(__dirname, '..', 'data dummy.csv');
  const { theses, lecturers: lecturerNames } = parseCSV(csvPath);
  console.log(`   Found ${theses.length} theses and ${lecturerNames.length} unique lecturers\n`);

  // Select 10 per year
  console.log('🎲 Selecting 10 theses per year (2014-2024)...');
  const selectedTheses = selectThesesPerYear(theses);
  console.log(`   Selected ${selectedTheses.length} theses\n`);

  // Create or find SUPER_ADMIN user
  console.log('👤 Creating/finding users...');
  let superAdmin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' }
  });

  if (!superAdmin) {
    superAdmin = await prisma.user.create({
      data: {
        username: 'superadmin',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
        role: 'SUPER_ADMIN',
        name: 'Super Administrator',
        email: 'superadmin@thesis.local',
        isActive: true
      }
    });
    console.log(`   ✓ Created Super Admin: ${superAdmin.name}`);
  } else {
    console.log(`   ✓ Found existing Super Admin: ${superAdmin.name}`);
  }

  // Create or find ADMIN user for submitter
  let submitter = await prisma.user.findFirst({
    where: { role: 'ADMIN' }
  });

  if (!submitter) {
    submitter = await prisma.user.create({
      data: {
        username: 'admin',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
        role: 'ADMIN',
        name: 'System Admin',
        email: 'admin@thesis.local',
        isActive: true
      }
    });
    console.log(`   ✓ Created Admin: ${submitter.name}`);
  } else {
    console.log(`   ✓ Found existing Admin: ${submitter.name}`);
  }
  console.log();

  // 1. Create Faculty
  console.log('🏛️  Creating Faculty...');
  const faculty = await prisma.faculty.create({
    data: {
      name: 'Fakultas Komunikasi dan Informasi',
      nameEn: 'Faculty of Communication and Information',
      code: 'FKI',
      description: 'Fakultas yang menaungi program studi komunikasi',
      isActive: true
    }
  });
  console.log(`   ✓ Created: ${faculty.name}\n`);

  // 2. Create Departments
  console.log('📚 Creating Departments...');
  const deptPR = await prisma.department.create({
    data: {
      facultyId: faculty.id,
      name: 'Ilmu Komunikasi (Public Relations)',
      nameEn: 'Communication Science (Public Relations)',
      code: 'PR',
      isActive: true
    }
  });
  console.log(`   ✓ Created: ${deptPR.name}`);

  const deptJournalism = await prisma.department.create({
    data: {
      facultyId: faculty.id,
      name: 'Ilmu Komunikasi (Jurnalistik)',
      nameEn: 'Communication Science (Journalism)',
      code: 'JRN',
      isActive: true
    }
  });
  console.log(`   ✓ Created: ${deptJournalism.name}\n`);

  // 3. Create Lecturers
  console.log('👨‍🏫 Creating Lecturers...');
  const lecturerMap = new Map();
  let createdCount = 0;
  let skippedCount = 0;

  for (const name of lecturerNames) {
    if (!name || name.length < 3) continue;

    // Format: displayName = "First Last", name = "Last, First"
    const parts = name.split(' ');
    const displayName = name; // Already normalized from CSV parsing
    const citationName = parts.length > 1
      ? `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' ')}`
      : name;

    // Check if lecturer already exists (case-insensitive)
    const existing = await prisma.lecturer.findFirst({
      where: {
        displayName: {
          equals: displayName,
          mode: 'insensitive'
        }
      }
    });

    if (existing) {
      // Lecturer already exists, use existing ID
      lecturerMap.set(name, existing.id);
      skippedCount++;
    } else {
      // Create new lecturer
      try {
        const lecturer = await prisma.lecturer.create({
          data: {
            name: citationName,
            displayName: displayName,
            departmentId: null, // Not linked to department
            isActive: true
          }
        });
        lecturerMap.set(name, lecturer.id);
        createdCount++;
      } catch (error) {
        console.error(`   ⚠️  Error creating lecturer "${name}": ${error.message}`);
      }
    }
  }
  console.log(`   ✓ Created ${createdCount} lecturers${skippedCount > 0 ? ` (${skippedCount} already existed)` : ''}\n`);

  // 4. Create Theses
  console.log('📖 Creating Theses...');
  console.log(`   Total theses to create: ${selectedTheses.length}`);

  if (selectedTheses.length === 0) {
    console.log('   ⚠️  WARNING: No theses selected! Check CSV data and selection logic.');
    console.log('   Skipping thesis creation...\n');
  }

  let created = 0;
  let errors = 0;
  let embargoStats = {
    PUBLIC: 0,
    EMBARGOED: 0,
    RESTRICTED: 0
  };

  for (const thesis of selectedTheses) {
    try {
      // Determine department
      const departmentId = thesis.concentration === 'Public Relation'
        ? deptPR.id
        : deptJournalism.id;

      // Extract keywords
      const keywordsId = extractKeywordsFromTitle(thesis.title, 'id');
      const keywordsEn = translateKeywords(keywordsId);

      // Generate abstracts
      const abstractId = generateLoremAbstract(3);
      const abstractEn = generateLoremAbstract(3);

      // Get advisor IDs
      const advisor1Id = thesis.advisor1 ? lecturerMap.get(thesis.advisor1) : null;
      const advisor2Id = thesis.advisor2 ? lecturerMap.get(thesis.advisor2) : null;

      // Random defense date within graduation year
      const defenseMonth = Math.floor(Math.random() * 12) + 1;
      const defenseDay = Math.floor(Math.random() * 28) + 1;
      const defenseDate = new Date(thesis.year, defenseMonth - 1, defenseDay);

      // Create thesis with published date
      const publishedDate = new Date(thesis.year, 2, 1); // Published in March of graduation year

      const createdThesis = await prisma.thesis.create({
        data: {
          departmentId: departmentId,
          submitterId: submitter.id,
          status: 'APPROVED',
          researchMethodCode: mapResearchMethod(thesis.method),
          title: thesis.title,
          titleEn: thesis.title, // Same for now
          authorName: thesis.studentName,
          studentId: thesis.npm,
          graduationYear: thesis.year,
          defenseDate: defenseDate,
          abstractId: abstractId,
          abstractEn: abstractEn,
          keywords: keywordsId,
          keywordsEn: keywordsEn,
          advisor1Id: advisor1Id,
          advisor2Id: advisor2Id,
          publishedAt: publishedDate,
          submittedAt: new Date(thesis.year, 0, 1),
          reviewedAt: new Date(thesis.year, 1, 1),
          reviewedById: submitter.id
        }
      });

      // Create thesis file with random embargo settings
      const embargoSettings = generateEmbargoSettings();

      // Create multiple thesis files (cover + chapters)
      const fileTypes = [
        { type: 'COVER', label: 'Cover & Approval', order: 1 },
        { type: 'CHAPTER_1', label: 'Chapter 1 - Introduction', order: 2 },
        { type: 'CHAPTER_2', label: 'Chapter 2 - Literature Review', order: 3 },
        { type: 'CHAPTER_3', label: 'Chapter 3 - Methodology', order: 4 },
        { type: 'CHAPTER_4', label: 'Chapter 4 - Results', order: 5 },
        { type: 'CHAPTER_5', label: 'Chapter 5 - Conclusion', order: 6 },
        { type: 'BIBLIOGRAPHY', label: 'Bibliography', order: 7 }
      ];

      for (const fileSpec of fileTypes) {
        await prisma.thesisFile.create({
          data: {
            thesisId: createdThesis.id,
            fileType: fileSpec.type,
            label: fileSpec.label,
            filename: `thesis_${thesis.npm}_${thesis.year}_${fileSpec.type.toLowerCase()}.pdf`,
            originalFilename: `${thesis.studentName.replace(/\s+/g, '_')}_${thesis.year}_${fileSpec.type.toLowerCase()}.pdf`,
            filePath: `/storage/theses/${thesis.year}/${thesis.npm}/${fileSpec.type.toLowerCase()}.pdf`,
            fileSize: Math.floor(Math.random() * 2000000) + 500000, // 0.5-2.5 MB per chapter
            mimeType: 'application/pdf',
            accessLevel: embargoSettings.accessLevel,
            embargoUntil: embargoSettings.embargoUntil,
            embargoReason: embargoSettings.embargoReason,
            sequenceOrder: fileSpec.order
          }
        });
      }

      // Track embargo statistics
      embargoStats[embargoSettings.accessLevel]++;

      created++;
      if (created % 10 === 0) {
        console.log(`   Progress: ${created}/${selectedTheses.length} theses created`);
      }
    } catch (error) {
      errors++;
      console.error(`   ⚠️  Error creating thesis "${thesis.title.substring(0, 50)}..."`);
      console.error(`      Error: ${error.message}`);
      if (errors <= 3) {
        console.error(`      Stack: ${error.stack?.split('\n')[0]}`);
      }
    }
  }

  console.log(`   ✓ Created ${created} theses${errors > 0 ? ` (${errors} errors)` : ''}\n`);

  // Summary
  const totalFiles = created * 7; // 7 files per thesis (cover + 5 chapters + bibliography)
  console.log('📊 Seed Summary:');
  console.log(`   Users: 2 (1 Super Admin, 1 Admin)`);
  console.log(`   Faculty: 1`);
  console.log(`   Departments: 2`);
  console.log(`   Lecturers: ${lecturerMap.size}`);
  console.log(`   Theses: ${created}`);
  console.log(`   Thesis Files: ${totalFiles} (7 files per thesis)`);
  console.log('   Status: All APPROVED & Published');
  console.log(`   Years: 2014-2024 (${Math.round(created / 11)} avg per year)`);
  console.log('\n🔒 Embargo Distribution (per thesis):');
  console.log(`   PUBLIC: ${embargoStats.PUBLIC} theses (${Math.round(embargoStats.PUBLIC / created * 100)}%)`);
  console.log(`   EMBARGOED: ${embargoStats.EMBARGOED} theses (${Math.round(embargoStats.EMBARGOED / created * 100)}%)`);
  console.log(`   RESTRICTED: ${embargoStats.RESTRICTED} theses (${Math.round(embargoStats.RESTRICTED / created * 100)}%)`);
  console.log('\n👤 Default Login Credentials:');
  console.log('   Super Admin: superadmin / password');
  console.log('   Admin: admin / password');
  console.log('\n✅ Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
