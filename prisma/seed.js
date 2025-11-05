import { PrismaClient, ThesisFileType, FileAccessLevel, ThesisStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const facultiesData = [
  {
    name: 'Fakultas Teknik',
    nameEn: 'Faculty of Engineering',
    code: 'FT',
    description: 'Fakultas dengan fokus pada bidang teknik dan rekayasa.',
  },
  {
    name: 'Fakultas Ekonomi dan Bisnis',
    nameEn: 'Faculty of Economics and Business',
    code: 'FEB',
    description: 'Fakultas yang mengelola program studi ekonomi dan bisnis.',
  },
  {
    name: 'Fakultas Ilmu Sosial dan Politik',
    nameEn: 'Faculty of Social and Political Sciences',
    code: 'FISIP',
    description: 'Fakultas yang mempelajari ilmu sosial serta politik.',
  },
];

const departmentTemplates = {
  FT: [
    { name: 'Teknik Informatika', nameEn: 'Informatics Engineering', code: 'FT-IF' },
    { name: 'Teknik Elektro', nameEn: 'Electrical Engineering', code: 'FT-EL' },
    { name: 'Teknik Sipil', nameEn: 'Civil Engineering', code: 'FT-SI' },
    { name: 'Teknik Mesin', nameEn: 'Mechanical Engineering', code: 'FT-ME' },
    { name: 'Teknik Industri', nameEn: 'Industrial Engineering', code: 'FT-IN' },
  ],
  FEB: [
    { name: 'Akuntansi', nameEn: 'Accounting', code: 'FEB-AK' },
    { name: 'Manajemen', nameEn: 'Management', code: 'FEB-MA' },
    { name: 'Ekonomi Pembangunan', nameEn: 'Development Economics', code: 'FEB-EP' },
    { name: 'Bisnis Digital', nameEn: 'Digital Business', code: 'FEB-BD' },
    { name: 'Keuangan', nameEn: 'Finance', code: 'FEB-KU' },
  ],
  FISIP: [
    { name: 'Ilmu Komunikasi', nameEn: 'Communication Science', code: 'FISIP-IK' },
    { name: 'Administrasi Publik', nameEn: 'Public Administration', code: 'FISIP-AP' },
    { name: 'Hubungan Internasional', nameEn: 'International Relations', code: 'FISIP-HI' },
    { name: 'Sosiologi', nameEn: 'Sociology', code: 'FISIP-SO' },
    { name: 'Ilmu Politik', nameEn: 'Political Science', code: 'FISIP-IP' },
  ],
};

const lecturerNames = [
  'Santoso, Budi',
  'Wijaya, Andi',
  'Pratama, Dedi',
  'Hutagalung, Maria',
  'Siregar, Rina',
  'Gunawan, Lina',
  'Mahardika, Yoga',
  'Saputra, Riko',
  'Putri, Ayu',
  'Susanto, Lilis',
  'Wibowo, Fajar',
  'Simanjuntak, Della',
  'Sudrajat, Heru',
  'Kusuma, Dewi',
  'Rahman, Iqbal',
  'Halomoan, Sari',
  'Yunus, Farah',
  'Basuki, Reza',
  'Harahap, Indra',
  'Utami, Sinta',
];

const thesisSamples = [
  {
    title: 'Analisis Implementasi Sistem Informasi Akademik Terintegrasi',
    titleEn: 'Analysis of Integrated Academic Information Systems Implementation',
    authorName: 'Rahma Putri',
    studentId: '2020012345',
    graduationYear: 2024,
    defenseDate: new Date('2024-03-15T09:00:00Z'),
    abstractId:
      'Penelitian ini mengevaluasi implementasi sistem informasi akademik terintegrasi pada perguruan tinggi.',
    abstractEn:
      'This study evaluates the implementation of an integrated academic information system in higher education.',
    keywords: 'sistem informasi; implementasi; perguruan tinggi',
    keywordsEn: 'information system; implementation; higher education',
    publishedAt: new Date('2024-04-01T00:00:00Z'),
  },
  {
    title: 'Pengaruh Kebijakan Fiskal Terhadap Pertumbuhan UMKM di Indonesia',
    titleEn: 'Impact of Fiscal Policy on MSME Growth in Indonesia',
    authorName: 'Adi Prakoso',
    studentId: '2019011122',
    graduationYear: 2024,
    defenseDate: new Date('2024-05-10T09:00:00Z'),
    abstractId:
      'Studi ini menganalisis dampak kebijakan fiskal terhadap pertumbuhan usaha mikro, kecil, dan menengah.',
    abstractEn:
      'This study analyses the impact of fiscal policy on the growth of micro, small, and medium enterprises.',
    keywords: 'kebijakan fiskal; UMKM; pertumbuhan ekonomi',
    keywordsEn: 'fiscal policy; MSME; economic growth',
    publishedAt: new Date('2024-05-20T00:00:00Z'),
  },
  {
    title: 'Strategi Komunikasi Pemerintah dalam Penanganan Krisis Kesehatan',
    titleEn: 'Government Communication Strategies in Managing Health Crises',
    authorName: 'Melati Sari',
    studentId: '2020022233',
    graduationYear: 2024,
    defenseDate: new Date('2024-06-05T09:00:00Z'),
    abstractId:
      'Penelitian ini mengidentifikasi strategi komunikasi pemerintah selama krisis kesehatan nasional.',
    abstractEn:
      'This research identifies government communication strategies during national health crises.',
    keywords: 'komunikasi publik; krisis kesehatan; strategi pemerintah',
    keywordsEn: 'public communication; health crisis; government strategy',
    publishedAt: new Date('2024-06-15T00:00:00Z'),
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
  return name
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

async function main() {
  console.log('Seeding database...');

  await prisma.statisticsLog.deleteMany();
  await prisma.thesisFile.deleteMany();
  await prisma.thesis.deleteMany();
  await prisma.lecturer.deleteMany();
  await prisma.department.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.user.deleteMany();

  const faculties = {};
  for (const facultyData of facultiesData) {
    const faculty = await prisma.faculty.create({ data: facultyData });
    faculties[faculty.code] = faculty;
  }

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

  const existingNidn = new Set();
  const lecturers = [];
  for (const [index, name] of lecturerNames.entries()) {
    const department = departments[index % departments.length];
    const email = `${slugifyName(name)}@university.edu`;
    const lecturer = await prisma.lecturer.create({
      data: {
        name,
        nidn: randomNidn(existingNidn),
        email,
        department: { connect: { id: department.id } },
      },
    });
    lecturers.push(lecturer);
  }

  const adminPassword = await bcrypt.hash('admin123', 10);
  const studentPassword = await bcrypt.hash('student123', 10);

  await prisma.user.create({
    data: {
      username: 'superadmin',
      password: adminPassword,
      role: UserRole.SUPER_ADMIN,
      name: 'Super Administrator',
      email: 'superadmin@university.edu',
    },
  });

  const adminUser = await prisma.user.create({
    data: {
      username: 'admin',
      password: adminPassword,
      role: UserRole.ADMIN,
      name: 'Administrator',
      email: 'admin@university.edu',
    },
  });

  const studentUsers = [];
  for (let i = 1; i <= 5; i += 1) {
    const student = await prisma.user.create({
      data: {
        username: `user${i}`,
        password: studentPassword,
        role: UserRole.ADMIN,
        name: `User ${i}`,
        email: `user${i}@university.edu`,
      },
    });
    studentUsers.push(student);
  }

  for (let i = 0; i < thesisSamples.length; i += 1) {
    const sample = thesisSamples[i];
    const department = departments[(i * 3) % departments.length];
    const submitter = studentUsers[i % studentUsers.length];
    const advisor1 = lecturers[(i * 2) % lecturers.length];
    const advisor2 = lecturers[(i * 2 + 1) % lecturers.length];
    const examiner1 = lecturers[(i * 3) % lecturers.length];
    const examiner2 = lecturers[(i * 3 + 2) % lecturers.length];
    const examiner3 = lecturers[(i * 3 + 4) % lecturers.length];

    const thesis = await prisma.thesis.create({
      data: {
        ...sample,
        status: ThesisStatus.APPROVED,
        submittedAt: new Date(sample.publishedAt.getTime() - 1000 * 60 * 60 * 24 * 30),
        reviewedAt: new Date(sample.publishedAt.getTime() - 1000 * 60 * 60 * 24 * 7),
        reviewerNotes: 'Approved after committee review.',
        viewCount: 120 + i * 15,
        downloadCount: 75 + i * 10,
        department: { connect: { id: department.id } },
        submitter: { connect: { id: submitter.id } },
        reviewer: { connect: { id: adminUser.id } },
        advisor1: { connect: { id: advisor1.id } },
        advisor2: { connect: { id: advisor2.id } },
        examiner1: { connect: { id: examiner1.id } },
        examiner2: { connect: { id: examiner2.id } },
        examiner3: { connect: { id: examiner3.id } },
      },
    });

    const filesData = thesisFileTypes.map((fileType, index) => ({
      thesis: { connect: { id: thesis.id } },
      fileType,
      filename: `${fileType.toLowerCase()}-${thesis.id}.pdf`,
      originalFilename: `${fileType.toLowerCase()}-original.pdf`,
      filePath: `public/uploads/theses/sample-${i + 1}.pdf`,
      fileSize: 1024 * 250,
      mimeType: 'application/pdf',
      checksum: null,
      accessLevel: FileAccessLevel.PUBLIC,
      sequenceOrder: index + 1,
    }));

    for (const fileData of filesData) {
      await prisma.thesisFile.create({ data: fileData });
    }
  }

  console.log('Seeding finished successfully.');
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
