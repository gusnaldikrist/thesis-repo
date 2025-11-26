import { PrismaClient, ThesisFileType, FileAccessLevel, ThesisStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seedResearchMethods() {
  const defaults = [
    { code: 'QUALITATIVE', name: 'Kualitatif', nameEn: 'Qualitative', isDefault: true, sortOrder: 10 },
    { code: 'QUANTITATIVE', name: 'Kuantitatif', nameEn: 'Quantitative', isDefault: true, sortOrder: 20 },
    { code: 'MIX_METHOD', name: 'Mix-Method', nameEn: 'Mixed Method', isDefault: true, sortOrder: 30 },
  ];

  for (const method of defaults) {
    // Use code as primary identifier
    await prisma.researchMethod.upsert({
      where: { code: method.code },
      update: {},
      create: method,
    });
  }
}

// Universitas Garut - Fakultas Komunikasi dan Informasi
const facultiesData = [
  {
    name: 'Fakultas Komunikasi dan Informasi',
    nameEn: 'Faculty of Communication and Information',
    code: 'FKOMINFO',
    description: 'Fakultas yang menyelenggarakan pendidikan dalam bidang komunikasi dan informasi.',
  },
];

// Program Studi / Jurusan
const departmentTemplates = {
  FKOMINFO: [
    { name: 'Ilmu Komunikasi (Public Relations)', nameEn: 'Communication Science (Public Relations)', code: 'FKOMINFO-PR' },
    { name: 'Ilmu Komunikasi (Jurnalistik)', nameEn: 'Communication Science (Journalism)', code: 'FKOMINFO-JR' },
  ],
};

// Dosen Pembimbing dari data real
const lecturerNames = [
  'Hendrawan, Heri',
  'Marlina, Neneng C',
  'Salamah, Ummu',
  'Dewi, Rosanti Utami',
  'Adnan, IIs Zilfah',
  'Nurhadi, Zikri Fachrul',
  'Mujianto, Haryadi',
  'Hermawandi, Yandi',
  'Raturahmi, Leadya',
];

// Data Skripsi Real dari Universitas Garut
const thesisData = [
  {
    year: 2018,
    studentName: 'Dwi Cahya Suiatna',
    npm: '2402714127',
    title: '"Bad News is Good News" pada Jurnalisme Televisi : Studi Dekriptif Kualitatif Tentang Pemberitaan "Bad News is Good News" pada iNews TV Bandung',
    titleEn: '"Bad News is Good News" in Television Journalism: A Descriptive Qualitative Study on "Bad News is Good News" Coverage on iNews TV Bandung',
    abstract: 'Penelitian ini menganalisis fenomena "bad news is good news" dalam jurnalisme televisi, khususnya pada pemberitaan iNews TV Bandung. Studi ini menggunakan pendekatan kualitatif deskriptif dengan teori 9 elemen berita dari Kovach dan Rosenstiel untuk mengungkap bagaimana berita negatif mendominasi tayangan dan implikasinya terhadap kualitas jurnalisme.',
    abstractEn: 'This study analyzes the "bad news is good news" phenomenon in television journalism, specifically in iNews TV Bandung coverage. Using a descriptive qualitative approach with Kovach and Rosenstiel\'s 9 elements of news theory, it reveals how negative news dominates broadcasts and its implications for journalism quality.',
    keywords: 'jurnalisme televisi, bad news, iNews TV, kualitas berita, media massa',
    keywordsEn: 'television journalism, bad news, iNews TV, news quality, mass media',
    theory: '9 elemen Berita oleh Kovach dan Rosenstiel',
    method: 'QUALITATIVE',
    concentration: 'Jurnalistik',
    advisor1Index: 0, // Heri Hendrawan
    advisor2Index: 1, // Neneng C Marlina
  },
  {
    year: 2019,
    studentName: 'Intan Sari Yulianti',
    npm: '24071115126',
    title: 'Penggunaan #MillenialsMemilih Sebagai Media Informasi Pemilu 2019 (Studi Deskriptif Kualitatif Penggunaan #Millenialsmemilih Sebagai Media Informasi Pemilu 2019 dalam Website IDN Times)',
    titleEn: 'Use of #MillenialsMemilih as Election Information Media 2019 (Descriptive Qualitative Study on #Millenialsmemilih as Election Information Media 2019 on IDN Times Website)',
    abstract: 'Penelitian ini mengkaji penggunaan tagar #MillenialsMemilih sebagai media informasi pemilu 2019 di platform IDN Times. Dengan pendekatan kualitatif dan teori agenda setting, studi ini menganalisis bagaimana media digital membentuk opini publik generasi milenial dalam konteks pemilu.',
    abstractEn: 'This research examines the use of #MillenialsMemilih hashtag as election information media in 2019 on the IDN Times platform. Using a qualitative approach and agenda-setting theory, this study analyzes how digital media shapes millennial public opinion in the election context.',
    keywords: 'milenial, pemilu 2019, media digital, agenda setting, IDN Times',
    keywordsEn: 'millennials, 2019 election, digital media, agenda setting, IDN Times',
    theory: 'Agenda Setting oleh McComb dan Shaw',
    method: 'MIX_METHOD',
    concentration: 'Public Relation',
    advisor1Index: null,
    advisor2Index: null,
  },
  {
    year: 2019,
    studentName: 'Ubu Ubaeduloh',
    npm: '2402713055',
    title: 'Acara Tradisi Korps Pedang Pora Pada Pernikahan Perwira TNI Angkatan Darat : Studi Etnografi Komunikasi dalam Acara Pernikahan Perwira TNI di Yonif Raider 303/SSM',
    titleEn: 'Pedang Pora Corps Tradition Ceremony at Army Officers\' Weddings: Communication Ethnography Study at TNI Officers\' Weddings at Yonif Raider 303/SSM',
    abstract: 'Penelitian etnografi komunikasi ini mengkaji tradisi korps pedang pora dalam pernikahan perwira TNI AD di Yonif Raider 303/SSM. Menggunakan teori etnografi komunikasi Hymes, studi ini mengungkap makna simbolik dan fungsi komunikasi dalam ritual militer yang kaya akan nilai-nilai kebangsaan.',
    abstractEn: 'This communication ethnography research examines the pedang pora corps tradition in Army officers\' weddings at Yonif Raider 303/SSM. Using Hymes\' communication ethnography theory, this study reveals symbolic meanings and communication functions in military rituals rich with national values.',
    keywords: 'etnografi komunikasi, tradisi militer, pedang pora, pernikahan TNI, ritual',
    keywordsEn: 'communication ethnography, military tradition, pedang pora, military wedding, ritual',
    theory: 'Etnografi Komunikasi oleh Hymes',
    method: 'QUALITATIVE',
    concentration: 'Public Relation',
    advisor1Index: 2, // Ummu Salamah
    advisor2Index: 3, // Rosanti Utami Dewi
  },
  {
    year: 2014,
    studentName: 'Yadin Saepul Rahman',
    npm: '2402710089',
    title: 'Aktivitas Employee Relations dalam Membina Hubungan Karyawan pada MQTV Bandung : studi Deskriptif Kualitatif pada MQTV Bandung',
    titleEn: 'Employee Relations Activities in Building Employee Relationships at MQTV Bandung: A Descriptive Qualitative Study at MQTV Bandung',
    abstract: 'Penelitian ini mendeskripsikan aktivitas employee relations dalam membina hubungan karyawan di MQTV Bandung menggunakan teori sistem sosial dari Katz dan Kahn. Studi kualitatif ini menganalisis strategi komunikasi internal dan program-program yang diterapkan untuk meningkatkan engagement karyawan.',
    abstractEn: 'This study describes employee relations activities in building employee relationships at MQTV Bandung using Katz and Kahn\'s social systems theory. This qualitative study analyzes internal communication strategies and programs implemented to increase employee engagement.',
    keywords: 'employee relations, komunikasi internal, MQTV, sistem sosial, engagement karyawan',
    keywordsEn: 'employee relations, internal communication, MQTV, social systems, employee engagement',
    theory: 'Teori Sistem Sosial oleh Katz dan Kahn',
    method: 'QUANTITATIVE',
    concentration: 'Public Relation',
    advisor1Index: 1, // Neneng C Marlina
    advisor2Index: 4, // IIs Zilfah Adnan
  },
  {
    year: 2018,
    studentName: 'Henry Septian',
    npm: '2402714107',
    title: 'Aktivitas Komunikasi dalam Ziarah Kubur: Studi Etnografi Aktivitas Komunikasi dalam tradisi Ziarah Kubur Makam Eyang Dalem Arif Muhammad di Kampung Pulo, Leles, Garut',
    titleEn: 'Communication Activities in Cemetery Pilgrimage: Ethnographic Study of Communication Activities in Cemetery Pilgrimage Tradition of Eyang Dalem Arif Muhammad Tomb in Kampung Pulo, Leles, Garut',
    abstract: 'Studi etnografi ini mengkaji aktivitas komunikasi dalam tradisi ziarah kubur di makam Eyang Dalem Arif Muhammad, Kampung Pulo, Garut. Menggunakan pendekatan etnografi komunikasi Hymes, penelitian ini mengungkap pola komunikasi ritual, makna simbolik, dan fungsi sosial-budaya dari tradisi ziarah dalam masyarakat Sunda.',
    abstractEn: 'This ethnographic study examines communication activities in cemetery pilgrimage traditions at Eyang Dalem Arif Muhammad tomb, Kampung Pulo, Garut. Using Hymes\' communication ethnography approach, this research reveals ritual communication patterns, symbolic meanings, and socio-cultural functions of pilgrimage traditions in Sundanese society.',
    keywords: 'etnografi komunikasi, ziarah kubur, tradisi Sunda, komunikasi ritual, budaya lokal',
    keywordsEn: 'communication ethnography, cemetery pilgrimage, Sundanese tradition, ritual communication, local culture',
    theory: 'Etnografi Komunikasi oleh Hymes',
    method: 'QUALITATIVE',
    concentration: 'Public Relation',
    advisor1Index: 2, // Ummu Salamah
    advisor2Index: 5, // Zikri Fachrul Nurhadi
  },
  {
    year: 2021,
    studentName: 'Fauzi Yudia Ardiwilaga',
    npm: '2402714023',
    title: 'Aktivitas Public Relations dalam Mengkomunikasikan Program Pengendalian Penduduk dan Keluarga Berencana di Kecamatan Karangpawitan',
    titleEn: 'Public Relations Activities in Communicating Population Control and Family Planning Programs in Karangpawitan District',
    abstract: 'Penelitian ini menganalisis aktivitas public relations dalam mengkomunikasikan program pengendalian penduduk dan KB di Kecamatan Karangpawitan menggunakan model proses manajemen PR dari Cutlip, Center, dan Broom. Studi ini mengevaluasi efektivitas strategi komunikasi yang diterapkan dalam sosialisasi program pemerintah kepada masyarakat.',
    abstractEn: 'This research analyzes public relations activities in communicating population control and family planning programs in Karangpawitan District using Cutlip, Center, and Broom\'s PR management process model. This study evaluates the effectiveness of communication strategies applied in government program socialization to the community.',
    keywords: 'public relations, keluarga berencana, komunikasi kesehatan, sosialisasi program, manajemen PR',
    keywordsEn: 'public relations, family planning, health communication, program socialization, PR management',
    theory: 'Model Proses Manajemen PR Cutlip, Center dan Broom',
    method: 'QUANTITATIVE',
    concentration: 'Public Relation',
    advisor1Index: 2, // Ummu Salamah
    advisor2Index: 4, // Iis Zilfah Adnan
  },
  {
    year: 2018,
    studentName: 'Razhip Alia Fahri Rozan',
    npm: '2402714103',
    title: 'Analisis Dramaturgi Kampanye Politik Calon Bupati dan Wakil Bupati Garut Melalui Media Sosial Instagram : Analisis Dramaturgi Kampanye Politik Calon Pasangan Rudy - Helmi Melalui Media Sosial Instagram di Pemilihan Bupati dan Wakil Bupati Periode 2018 - 2023',
    titleEn: 'Dramaturgical Analysis of Political Campaign of Regent and Vice Regent Candidates of Garut Through Instagram Social Media: Dramaturgical Analysis of Rudy-Helmi Candidate Pair Political Campaign Through Instagram in Regent and Vice Regent Election Period 2018-2023',
    abstract: 'Penelitian ini menganalisis kampanye politik pasangan calon Bupati Garut Rudy-Helmi melalui Instagram menggunakan teori dramaturgi Erving Goffman. Studi ini mengungkap strategi impression management, front stage dan back stage performance dalam kampanye digital, serta bagaimana media sosial digunakan untuk membentuk citra politik.',
    abstractEn: 'This study analyzes the political campaign of Garut Regent candidate pair Rudy-Helmi through Instagram using Erving Goffman\'s dramaturgy theory. This study reveals impression management strategies, front stage and back stage performances in digital campaigns, and how social media is used to shape political image.',
    keywords: 'dramaturgi, kampanye politik, media sosial, Instagram, komunikasi politik, Pilkada Garut',
    keywordsEn: 'dramaturgy, political campaign, social media, Instagram, political communication, Garut local election',
    theory: 'Analisis Dramaturgi oleh Erving Goffman',
    method: 'MIX_METHOD',
    concentration: 'Public Relation',
    advisor1Index: 6, // Haryadi Mujianto
    advisor2Index: 7, // Yandi Hermawandi
  },
  {
    year: 2024,
    studentName: 'Fitri Yunitasari',
    npm: '2407112018',
    title: 'Analisis Fenomenologi pada Tayangan Tiutube Opra Entertainment Episode Mahatir bagi Remaja',
    titleEn: 'Phenomenological Analysis of Tiutube Opra Entertainment Mahatir Episode for Teenagers',
    abstract: 'Penelitian fenomenologi ini mengkaji pengalaman remaja dalam menonton tayangan Tiutube Opra Entertainment episode Mahatir. Menggunakan pendekatan fenomenologi Schutz dan Husserl, studi ini mengungkap makna subjektif, interpretasi, dan dampak konten digital entertainment terhadap persepsi dan perilaku remaja.',
    abstractEn: 'This phenomenological research examines teenagers\' experiences in watching Tiutube Opra Entertainment Mahatir episode. Using Schutz and Husserl\'s phenomenological approach, this study reveals subjective meanings, interpretations, and the impact of digital entertainment content on teenagers\' perceptions and behaviors.',
    keywords: 'fenomenologi, media digital, YouTube, remaja, konten entertainment',
    keywordsEn: 'phenomenology, digital media, YouTube, teenagers, entertainment content',
    theory: 'Fenomenologi Schutz & Husserl',
    method: 'QUALITATIVE',
    concentration: 'Public Relation',
    advisor1Index: 8, // Leadya Raturahmi
    advisor2Index: 3, // Rosanti Utami Dewi
  },
];

const thesisFileTypes = [
  ThesisFileType.COVER,
  ThesisFileType.CHAPTER_1,
  ThesisFileType.CHAPTER_2,
  ThesisFileType.CHAPTER_3,
  ThesisFileType.CHAPTER_4,
  ThesisFileType.CHAPTER_5,
  ThesisFileType.BIBLIOGRAPHY,
];

function randomNidn(existing) {
  let nidn;
  do {
    nidn = Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join('');
  } while (existing.has(nidn));
  existing.add(nidn);
  return nidn;
}

function slugifyName(name) {
  // Convert "Last, First" format to "last-first" for email
  return name
    .toLowerCase()
    .replace(/,\s*/g, '-')
    .replace(/[^a-z-]+/g, '')
    .replace(/(^-|-$)+/g, '');
}

function reverseNameToDisplayFormat(name) {
  // Convert "Last, First" to "First Last" for displayName
  if (!name) return '';
  const trimmed = name.trim();

  // If contains comma, reverse it
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map(p => p.trim());
    const lastName = parts[0];
    const firstName = parts[1] || '';
    return firstName ? `${firstName} ${lastName}` : lastName;
  }

  // If no comma, return as is
  return trimmed;
}

async function main() {
  console.log('Seeding database with Universitas Garut data...');

  // Clean existing data
  console.log('Cleaning existing data...');
  await prisma.statisticsLog.deleteMany();
  await prisma.thesisFile.deleteMany();
  await prisma.thesis.deleteMany();
  await prisma.lecturer.deleteMany();
  await prisma.department.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.user.deleteMany();

  // Create faculty
  console.log('Creating faculty...');
  const faculties = {};
  for (const facultyData of facultiesData) {
    const faculty = await prisma.faculty.create({ data: facultyData });
    faculties[faculty.code] = faculty;
  }

  // Create departments
  console.log('Creating departments...');
  const departments = [];
  for (const [code, templates] of Object.entries(departmentTemplates)) {
    const faculty = faculties[code];
    for (const template of templates) {
      const department = await prisma.department.create({
        data: {
          ...template,
          faculty: { connect: { id: faculty.id } },
        },
      });
      departments.push(department);
    }
  }

  // Map departments by concentration
  const prDept = departments.find((d) => d.code === 'FKOMINFO-PR');
  const jrDept = departments.find((d) => d.code === 'FKOMINFO-JR');

  // Create lecturers
  console.log('Creating lecturers...');
  const existingNidn = new Set();
  const lecturers = [];
  for (const [index, name] of lecturerNames.entries()) {
    // Alternate between PR and Journalism departments
    const department = index % 2 === 0 ? prDept : jrDept;
    const email = `${slugifyName(name)}@uniga.ac.id`;
    const lecturer = await prisma.lecturer.create({
      data: {
        name,
        displayName: reverseNameToDisplayFormat(name),
        nidn: randomNidn(existingNidn),
        email,
        department: { connect: { id: department.id } },
      },
    });
    lecturers.push(lecturer);
  }

  // Create users (admin accounts only, no student accounts)
  console.log('Creating admin users...');
  const adminPassword = await bcrypt.hash('admin123', 10);

  await prisma.user.create({
    data: {
      username: 'superadmin',
      password: adminPassword,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      email: 'superadmin@uniga.ac.id',
    },
  });

  const adminUser = await prisma.user.create({
    data: {
      username: 'admin',
      password: adminPassword,
      role: UserRole.ADMIN,
      name: 'Administrator',
      email: 'admin@uniga.ac.id',
    },
  });

  // Create theses from real data
  console.log('Creating theses...');
  for (const [index, data] of thesisData.entries()) {
    const department = data.concentration === 'Jurnalistik' ? jrDept : prDept;

    // Determine advisors
    const advisor1 = data.advisor1Index !== null ? lecturers[data.advisor1Index] : lecturers[0];
    const advisor2 = data.advisor2Index !== null ? lecturers[data.advisor2Index] : lecturers[1];

    // Assign examiners (different from advisors)
    const examiner1 = lecturers[(index * 3) % lecturers.length];
    const examiner2 = lecturers[(index * 3 + 2) % lecturers.length];
    const examiner3 = lecturers[(index * 3 + 4) % lecturers.length];

    // Calculate dates
    const publishedAt = new Date(`${data.year}-07-15T00:00:00Z`);
    const reviewedAt = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 7);
    const submittedAt = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 30);
    const defenseDate = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 14);

    // Vary view and download counts based on year (older = more views)
    const yearsOld = 2024 - data.year;
    const baseViews = 100 + (yearsOld * 50) + Math.floor(Math.random() * 150);
    const baseDownloads = Math.floor(baseViews * (0.3 + Math.random() * 0.3));

    const thesis = await prisma.thesis.create({
      data: {
        title: data.title,
        titleEn: data.titleEn,
        authorName: data.studentName,
        studentId: data.npm,
        graduationYear: data.year,
        defenseDate,
        abstractId: data.abstract,
        abstractEn: data.abstractEn,
        keywords: data.keywords,
        keywordsEn: data.keywordsEn,
        researchMethod: data.method ? { connect: { code: data.method } } : undefined,
        status: ThesisStatus.APPROVED,
        submittedAt,
        reviewedAt,
        publishedAt,
        reviewerNotes: 'Approved after committee review.',
        viewCount: baseViews,
        downloadCount: baseDownloads,
        department: { connect: { id: department.id } },
        submitter: { connect: { id: adminUser.id } },
        reviewer: { connect: { id: adminUser.id } },
        advisor1: { connect: { id: advisor1.id } },
        advisor2: advisor2 ? { connect: { id: advisor2.id } } : undefined,
        examiner1: { connect: { id: examiner1.id } },
        examiner2: { connect: { id: examiner2.id } },
        examiner3: { connect: { id: examiner3.id } },
      },
    });

    // Create thesis files
    const filesData = thesisFileTypes.map((fileType, fileIndex) => ({
      thesis: { connect: { id: thesis.id } },
      fileType,
      filename: `${fileType.toLowerCase()}-${thesis.id}.pdf`,
      originalFilename: `${data.studentName.replace(/\s+/g, '_')}-${fileType.toLowerCase()}.pdf`,
      filePath: `public/uploads/theses/${thesis.id}/${fileType.toLowerCase()}.pdf`,
      fileSize: 1024 * (200 + Math.floor(Math.random() * 300)),
      mimeType: 'application/pdf',
      checksum: null,
      accessLevel: FileAccessLevel.PUBLIC,
      sequenceOrder: fileIndex + 1,
    }));

    for (const fileData of filesData) {
      await prisma.thesisFile.create({ data: fileData });
    }

    console.log(`✓ Created thesis: ${data.title.substring(0, 60)}...`);
  }

  console.log('\n✅ Seeding finished successfully!');
  console.log(`\nSummary:`);
  console.log(`- Institution: Universitas Garut`);
  console.log(`- Faculty: Fakultas Komunikasi dan Informasi (FKOMINFO)`);
  console.log(`- Departments: 2 (Public Relations, Jurnalistik)`);
  console.log(`- Lecturers: ${lecturers.length}`);
  console.log(`- Admin Users: 2 (superadmin, admin)`);
  console.log(`- Theses: ${thesisData.length} (all approved)`);
  console.log(`- Years: 2014-2024`);
  console.log(`\nLogin credentials:`);
  console.log(`- Super Admin: superadmin / admin123`);
  console.log(`- Admin: admin / admin123`);
}

/* COMMENTED OUT - This is for dummy data seeding
async function main() {
  await seedResearchMethods();

  await prisma.thesisFile.deleteMany();
  await prisma.statisticsLog.deleteMany();
  await prisma.thesis.deleteMany();
  await prisma.lecturer.deleteMany();
  await prisma.department.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.user.deleteMany();

  // Create faculty
  console.log('Creating faculty...');
  const faculties = {};
  for (const facultyData of facultiesData) {
    const faculty = await prisma.faculty.create({ data: facultyData });
    faculties[faculty.code] = faculty;
  }

  // Create departments
  console.log('Creating departments...');
  const departments = [];
  for (const [code, templates] of Object.entries(departmentTemplates)) {
    const faculty = faculties[code];
    for (const template of templates) {
      const department = await prisma.department.create({
        data: {
          ...template,
          faculty: { connect: { id: faculty.id } },
        },
      });
      departments.push(department);
    }
  }

  // Map departments by concentration
  const prDept = departments.find((d) => d.code === 'FKOMINFO-PR');
  const jrDept = departments.find((d) => d.code === 'FKOMINFO-JR');

  // Create lecturers
  console.log('Creating lecturers...');
  const existingNidn = new Set();
  const lecturers = [];
  for (const [index, name] of lecturerNames.entries()) {
    // Alternate between PR and Journalism departments
    const department = index % 2 === 0 ? prDept : jrDept;
    const email = `${slugifyName(name)}@uniga.ac.id`;
    const lecturer = await prisma.lecturer.create({
      data: {
        name,
        displayName: reverseNameToDisplayFormat(name),
        nidn: randomNidn(existingNidn),
        email,
        department: { connect: { id: department.id } },
      },
    });
    lecturers.push(lecturer);
  }

  // Create users (admin accounts only, no student accounts)
  console.log('Creating admin users...');
  const adminPassword = await bcrypt.hash('admin123', 10);

  await prisma.user.create({
    data: {
      username: 'superadmin',
      password: adminPassword,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      email: 'superadmin@uniga.ac.id',
    },
  });

  const adminUser = await prisma.user.create({
    data: {
      username: 'admin',
      password: adminPassword,
      role: UserRole.ADMIN,
      name: 'Administrator',
      email: 'admin@uniga.ac.id',
    },
  });

  // Create theses from real data
  console.log('Creating theses...');
  for (const [index, data] of thesisData.entries()) {
    const department = data.concentration === 'Jurnalistik' ? jrDept : prDept;

    // Determine advisors
    const advisor1 = data.advisor1Index !== null ? lecturers[data.advisor1Index] : lecturers[0];
    const advisor2 = data.advisor2Index !== null ? lecturers[data.advisor2Index] : lecturers[1];

    // Assign examiners (different from advisors)
    const examiner1 = lecturers[(index * 3) % lecturers.length];
    const examiner2 = lecturers[(index * 3 + 2) % lecturers.length];
    const examiner3 = lecturers[(index * 3 + 4) % lecturers.length];

    // Calculate dates
    const publishedAt = new Date(`${data.year}-07-15T00:00:00Z`);
    const reviewedAt = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 7);
    const submittedAt = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 30);
    const defenseDate = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 14);

    // Vary view and download counts based on year (older = more views)
    const yearsOld = 2024 - data.year;
    const baseViews = 100 + yearsOld * 50 + Math.floor(Math.random() * 150);
    const baseDownloads = Math.floor(baseViews * (0.3 + Math.random() * 0.3));

    const thesis = await prisma.thesis.create({
      data: {
        title: data.title,
        titleEn: data.titleEn,
        authorName: data.studentName,
        studentId: data.npm,
        graduationYear: data.year,
        defenseDate,
        abstractId: data.abstract,
        abstractEn: data.abstractEn,
        keywords: data.keywords,
        keywordsEn: data.keywordsEn,
        researchMethod: data.method ? { connect: { code: data.method } } : undefined,
        status: ThesisStatus.APPROVED,
        submittedAt,
        reviewedAt,
        publishedAt,
        reviewerNotes: 'Approved after committee review.',
        viewCount: baseViews,
        downloadCount: baseDownloads,
        department: { connect: { id: department.id } },
        submitter: { connect: { id: adminUser.id } },
        reviewer: { connect: { id: adminUser.id } },
        advisor1: { connect: { id: advisor1.id } },
        advisor2: advisor2 ? { connect: { id: advisor2.id } } : undefined,
        examiner1: { connect: { id: examiner1.id } },
        examiner2: { connect: { id: examiner2.id } },
        examiner3: { connect: { id: examiner3.id } },
      },
    });

    const filesData = thesisFileTypes.map((fileType, fileIndex) => ({
      thesis: { connect: { id: thesis.id } },
      fileType,
      filename: `${fileType.toLowerCase()}-${thesis.id}.pdf`,
      originalFilename: `${data.studentName.replace(/\s+/g, '_')}-${fileType.toLowerCase()}.pdf`,
      filePath: `public/uploads/theses/${thesis.id}/${fileType.toLowerCase()}.pdf`,
      fileSize: 1024 * (200 + Math.floor(Math.random() * 300)),
      mimeType: 'application/pdf',
      checksum: null,
      accessLevel: FileAccessLevel.PUBLIC,
      sequenceOrder: fileIndex + 1,
    }));

    for (const fileData of filesData) {
      await prisma.thesisFile.create({ data: fileData });
    }

    console.log(`�o" Created thesis: ${data.title.substring(0, 60)}...`);
  }

  console.log('\n�o. Seeding finished successfully!');
  console.log(`\nSummary:`);
  console.log(`- Institution: Universitas Garut`);
  console.log(`- Faculty: Fakultas Komunikasi dan Informasi (FKOMINFO)`);
  console.log(`- Departments: 2 (Public Relations, Jurnalistik)`);
  console.log(`- Lecturers: ${lecturers.length}`);
  console.log(`- Admin Users: 2 (superadmin, admin)`);
  console.log(`- Theses: ${thesisData.length} (all approved)`);
  console.log(`- Years: 2014-2024`);
  console.log(`\nLogin credentials:`);
  console.log(`- Super Admin: superadmin / admin123`);
  console.log(`- Admin: admin / admin123`);
}
*/ // END COMMENTED OUT SECTION

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
