import { PrismaClient, ThesisFileType, FileAccessLevel, ThesisStatus, UserRole, ResearchMethod } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// Enhanced faculties - typical Indonesian university structure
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
  {
    name: 'Fakultas Kedokteran',
    nameEn: 'Faculty of Medicine',
    code: 'FK',
    description: 'Fakultas yang menyelenggarakan pendidikan kedokteran dan kesehatan.',
  },
  {
    name: 'Fakultas Hukum',
    nameEn: 'Faculty of Law',
    code: 'FH',
    description: 'Fakultas yang mempelajari ilmu hukum dan perundang-undangan.',
  },
  {
    name: 'Fakultas Keguruan dan Ilmu Pendidikan',
    nameEn: 'Faculty of Teacher Training and Education',
    code: 'FKIP',
    description: 'Fakultas untuk menghasilkan tenaga pendidik profesional.',
  },
  {
    name: 'Fakultas Pertanian',
    nameEn: 'Faculty of Agriculture',
    code: 'FP',
    description: 'Fakultas yang fokus pada bidang pertanian dan agroindustri.',
  },
  {
    name: 'Fakultas Ilmu Budaya',
    nameEn: 'Faculty of Cultural Sciences',
    code: 'FIB',
    description: 'Fakultas yang mempelajari bahasa, sastra, dan budaya.',
  },
];

// Comprehensive department templates
const departmentTemplates = {
  FT: [
    { name: 'Teknik Informatika', nameEn: 'Informatics Engineering', code: 'FT-IF' },
    { name: 'Teknik Elektro', nameEn: 'Electrical Engineering', code: 'FT-EL' },
    { name: 'Teknik Sipil', nameEn: 'Civil Engineering', code: 'FT-SI' },
    { name: 'Teknik Mesin', nameEn: 'Mechanical Engineering', code: 'FT-ME' },
    { name: 'Teknik Industri', nameEn: 'Industrial Engineering', code: 'FT-IN' },
    { name: 'Arsitektur', nameEn: 'Architecture', code: 'FT-AR' },
  ],
  FEB: [
    { name: 'Akuntansi', nameEn: 'Accounting', code: 'FEB-AK' },
    { name: 'Manajemen', nameEn: 'Management', code: 'FEB-MA' },
    { name: 'Ekonomi Pembangunan', nameEn: 'Development Economics', code: 'FEB-EP' },
    { name: 'Bisnis Digital', nameEn: 'Digital Business', code: 'FEB-BD' },
    { name: 'Ekonomi Islam', nameEn: 'Islamic Economics', code: 'FEB-EI' },
  ],
  FISIP: [
    { name: 'Ilmu Komunikasi', nameEn: 'Communication Science', code: 'FISIP-IK' },
    { name: 'Administrasi Publik', nameEn: 'Public Administration', code: 'FISIP-AP' },
    { name: 'Hubungan Internasional', nameEn: 'International Relations', code: 'FISIP-HI' },
    { name: 'Sosiologi', nameEn: 'Sociology', code: 'FISIP-SO' },
    { name: 'Ilmu Politik', nameEn: 'Political Science', code: 'FISIP-IP' },
  ],
  FK: [
    { name: 'Pendidikan Kedokteran', nameEn: 'Medical Education', code: 'FK-PD' },
    { name: 'Ilmu Keperawatan', nameEn: 'Nursing Science', code: 'FK-KP' },
    { name: 'Farmasi', nameEn: 'Pharmacy', code: 'FK-FA' },
    { name: 'Kesehatan Masyarakat', nameEn: 'Public Health', code: 'FK-KM' },
  ],
  FH: [
    { name: 'Ilmu Hukum', nameEn: 'Law', code: 'FH-IH' },
    { name: 'Hukum Bisnis', nameEn: 'Business Law', code: 'FH-HB' },
  ],
  FKIP: [
    { name: 'Pendidikan Bahasa Indonesia', nameEn: 'Indonesian Language Education', code: 'FKIP-BI' },
    { name: 'Pendidikan Bahasa Inggris', nameEn: 'English Language Education', code: 'FKIP-BE' },
    { name: 'Pendidikan Matematika', nameEn: 'Mathematics Education', code: 'FKIP-PM' },
    { name: 'Pendidikan Fisika', nameEn: 'Physics Education', code: 'FKIP-PF' },
    { name: 'Pendidikan Kimia', nameEn: 'Chemistry Education', code: 'FKIP-PK' },
  ],
  FP: [
    { name: 'Agroteknologi', nameEn: 'Agrotechnology', code: 'FP-AT' },
    { name: 'Agribisnis', nameEn: 'Agribusiness', code: 'FP-AB' },
    { name: 'Peternakan', nameEn: 'Animal Husbandry', code: 'FP-PT' },
  ],
  FIB: [
    { name: 'Sastra Indonesia', nameEn: 'Indonesian Literature', code: 'FIB-SI' },
    { name: 'Sastra Inggris', nameEn: 'English Literature', code: 'FIB-SE' },
    { name: 'Sejarah', nameEn: 'History', code: 'FIB-SJ' },
  ],
};

// Expanded lecturer names (Indonesian format: Last, First)
const lecturerNames = [
  'Santoso, Budi', 'Wijaya, Andi', 'Pratama, Dedi', 'Hutagalung, Maria',
  'Siregar, Rina', 'Gunawan, Lina', 'Mahardika, Yoga', 'Saputra, Riko',
  'Putri, Ayu', 'Susanto, Lilis', 'Wibowo, Fajar', 'Simanjuntak, Della',
  'Sudrajat, Heru', 'Kusuma, Dewi', 'Rahman, Iqbal', 'Halomoan, Sari',
  'Yunus, Farah', 'Basuki, Reza', 'Harahap, Indra', 'Utami, Sinta',
  'Nugroho, Agus', 'Puspita, Ratna', 'Setiawan, Dian', 'Kurniawan, Eko',
  'Fitriani, Siti', 'Hermawan, Yudi', 'Maharani, Lestari', 'Hidayat, Ahmad',
  'Anggraini, Nina', 'Permana, Ade', 'Rahmawati, Endah', 'Cahyono, Bambang',
  'Oktaviani, Rina', 'Prabowo, Joko', 'Handayani, Sri', 'Wulandari, Dwi',
  'Prasetyo, Hadi', 'Safitri, Aisyah', 'Irawan, Tri', 'Novita, Kartika',
  'Suharto, Eko', 'Mulyani, Ani', 'Firmansyah, Deni', 'Lestari, Wulan',
  'Hakim, Abdul', 'Rosdiana, Ika', 'Budiman, Arif', 'Rahayu, Indri',
  'Taufik, Muhammad', 'Syahputra, Dimas', 'Andriani, Fitri', 'Saputro, Bimo',
  'Maulana, Rizki', 'Fahmi, Ilham', 'Nurjanah, Erni', 'Ramadhan, Faris',
  'Pertiwi, Citra', 'Fadli, Hasan', 'Sari, Melinda', 'Iskandar, Yoga',
];

// Comprehensive thesis data
const thesisTitles = [
  {
    title: 'Analisis Implementasi Sistem Informasi Akademik Terintegrasi',
    titleEn: 'Analysis of Integrated Academic Information Systems Implementation',
    abstract: 'Penelitian ini mengevaluasi implementasi sistem informasi akademik terintegrasi pada perguruan tinggi dengan menggunakan metode kualitatif melalui wawancara dan observasi.',
    abstractEn: 'This study evaluates the implementation of an integrated academic information system in higher education using qualitative methods through interviews and observations.',
    keywords: 'sistem informasi; implementasi; perguruan tinggi; integrasi',
    keywordsEn: 'information system; implementation; higher education; integration',
    method: ResearchMethod.QUALITATIVE,
  },
  {
    title: 'Pengaruh Kebijakan Fiskal Terhadap Pertumbuhan UMKM di Indonesia',
    titleEn: 'Impact of Fiscal Policy on MSME Growth in Indonesia',
    abstract: 'Studi ini menganalisis dampak kebijakan fiskal terhadap pertumbuhan usaha mikro, kecil, dan menengah menggunakan analisis regresi berganda.',
    abstractEn: 'This study analyses the impact of fiscal policy on the growth of micro, small, and medium enterprises using multiple regression analysis.',
    keywords: 'kebijakan fiskal; UMKM; pertumbuhan ekonomi; analisis regresi',
    keywordsEn: 'fiscal policy; MSME; economic growth; regression analysis',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Strategi Komunikasi Pemerintah dalam Penanganan Krisis Kesehatan',
    titleEn: 'Government Communication Strategies in Managing Health Crises',
    abstract: 'Penelitian ini mengidentifikasi strategi komunikasi pemerintah selama krisis kesehatan nasional melalui analisis konten media massa.',
    abstractEn: 'This research identifies government communication strategies during national health crises through mass media content analysis.',
    keywords: 'komunikasi publik; krisis kesehatan; strategi pemerintah; media massa',
    keywordsEn: 'public communication; health crisis; government strategy; mass media',
    method: ResearchMethod.MIX_METHOD,
  },
  {
    title: 'Pengembangan Aplikasi Mobile untuk Monitoring Kesehatan Pasien',
    titleEn: 'Mobile Application Development for Patient Health Monitoring',
    abstract: 'Penelitian ini mengembangkan aplikasi mobile berbasis Android untuk monitoring kesehatan pasien secara real-time menggunakan metodologi SDLC.',
    abstractEn: 'This research develops an Android-based mobile application for real-time patient health monitoring using SDLC methodology.',
    keywords: 'aplikasi mobile; kesehatan; monitoring; Android; SDLC',
    keywordsEn: 'mobile application; health; monitoring; Android; SDLC',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Analisis Faktor-Faktor yang Mempengaruhi Keputusan Investasi',
    titleEn: 'Analysis of Factors Affecting Investment Decisions',
    abstract: 'Studi ini menganalisis faktor-faktor yang mempengaruhi keputusan investasi pada pasar modal Indonesia dengan menggunakan metode survei.',
    abstractEn: 'This study analyzes factors affecting investment decisions in the Indonesian capital market using survey methods.',
    keywords: 'investasi; pasar modal; keputusan; analisis faktor',
    keywordsEn: 'investment; capital market; decision; factor analysis',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Implementasi Metode Machine Learning untuk Prediksi Harga Saham',
    titleEn: 'Implementation of Machine Learning Methods for Stock Price Prediction',
    abstract: 'Penelitian ini mengimplementasikan algoritma machine learning untuk memprediksi harga saham dengan akurasi tinggi menggunakan data historis.',
    abstractEn: 'This research implements machine learning algorithms to predict stock prices with high accuracy using historical data.',
    keywords: 'machine learning; prediksi; harga saham; algoritma',
    keywordsEn: 'machine learning; prediction; stock price; algorithm',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Perancangan Sistem Keamanan Jaringan Menggunakan Intrusion Detection System',
    titleEn: 'Network Security System Design Using Intrusion Detection System',
    abstract: 'Penelitian ini merancang sistem keamanan jaringan menggunakan IDS untuk mendeteksi dan mencegah serangan cyber.',
    abstractEn: 'This research designs a network security system using IDS to detect and prevent cyber attacks.',
    keywords: 'keamanan jaringan; IDS; cyber security; deteksi intrusi',
    keywordsEn: 'network security; IDS; cyber security; intrusion detection',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Analisis Kinerja Keuangan Perusahaan Perbankan di Bursa Efek Indonesia',
    titleEn: 'Analysis of Financial Performance of Banking Companies on Indonesia Stock Exchange',
    abstract: 'Studi ini menganalisis kinerja keuangan perusahaan perbankan menggunakan rasio keuangan dan analisis komparatif.',
    abstractEn: 'This study analyzes the financial performance of banking companies using financial ratios and comparative analysis.',
    keywords: 'kinerja keuangan; perbankan; rasio keuangan; bursa efek',
    keywordsEn: 'financial performance; banking; financial ratios; stock exchange',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Pengaruh Media Sosial Terhadap Perilaku Konsumen Generasi Milenial',
    titleEn: 'The Influence of Social Media on Millennial Consumer Behavior',
    abstract: 'Penelitian ini mengkaji pengaruh media sosial terhadap perilaku konsumen generasi milenial menggunakan metode mixed methods.',
    abstractEn: 'This research examines the influence of social media on millennial consumer behavior using mixed methods.',
    keywords: 'media sosial; perilaku konsumen; milenial; digital marketing',
    keywordsEn: 'social media; consumer behavior; millennial; digital marketing',
    method: ResearchMethod.MIX_METHOD,
  },
  {
    title: 'Optimasi Produksi Menggunakan Metode Linear Programming',
    titleEn: 'Production Optimization Using Linear Programming Methods',
    abstract: 'Penelitian ini mengoptimasi proses produksi menggunakan metode linear programming untuk meningkatkan efisiensi.',
    abstractEn: 'This research optimizes production processes using linear programming methods to increase efficiency.',
    keywords: 'optimasi; produksi; linear programming; efisiensi',
    keywordsEn: 'optimization; production; linear programming; efficiency',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Sistem Pakar Diagnosa Penyakit Tanaman Padi Berbasis Web',
    titleEn: 'Web-Based Expert System for Rice Plant Disease Diagnosis',
    abstract: 'Penelitian ini mengembangkan sistem pakar berbasis web untuk mendiagnosa penyakit pada tanaman padi menggunakan forward chaining.',
    abstractEn: 'This research develops a web-based expert system to diagnose rice plant diseases using forward chaining.',
    keywords: 'sistem pakar; diagnosa; penyakit tanaman; forward chaining',
    keywordsEn: 'expert system; diagnosis; plant disease; forward chaining',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Analisis Sentimen Opini Publik di Twitter Menggunakan Natural Language Processing',
    titleEn: 'Public Opinion Sentiment Analysis on Twitter Using Natural Language Processing',
    abstract: 'Studi ini menganalisis sentimen opini publik di Twitter menggunakan teknik NLP dan machine learning.',
    abstractEn: 'This study analyzes public opinion sentiment on Twitter using NLP and machine learning techniques.',
    keywords: 'analisis sentimen; Twitter; NLP; machine learning',
    keywordsEn: 'sentiment analysis; Twitter; NLP; machine learning',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Penerapan Metode Agile dalam Pengembangan Perangkat Lunak',
    titleEn: 'Application of Agile Methods in Software Development',
    abstract: 'Penelitian ini menerapkan metodologi Agile dalam pengembangan perangkat lunak untuk meningkatkan produktivitas tim.',
    abstractEn: 'This research applies Agile methodology in software development to increase team productivity.',
    keywords: 'Agile; pengembangan perangkat lunak; Scrum; produktivitas',
    keywordsEn: 'Agile; software development; Scrum; productivity',
    method: ResearchMethod.QUALITATIVE,
  },
  {
    title: 'Evaluasi Implementasi E-Government di Pemerintahan Daerah',
    titleEn: 'Evaluation of E-Government Implementation in Local Government',
    abstract: 'Penelitian ini mengevaluasi implementasi e-government di pemerintahan daerah menggunakan framework COBIT.',
    abstractEn: 'This research evaluates e-government implementation in local government using the COBIT framework.',
    keywords: 'e-government; pemerintahan daerah; evaluasi; COBIT',
    keywordsEn: 'e-government; local government; evaluation; COBIT',
    method: ResearchMethod.MIX_METHOD,
  },
  {
    title: 'Analisis Pengaruh Corporate Social Responsibility Terhadap Citra Perusahaan',
    titleEn: 'Analysis of Corporate Social Responsibility Impact on Corporate Image',
    abstract: 'Studi ini menganalisis pengaruh program CSR terhadap citra perusahaan menggunakan analisis regresi.',
    abstractEn: 'This study analyzes the impact of CSR programs on corporate image using regression analysis.',
    keywords: 'CSR; citra perusahaan; tanggung jawab sosial; analisis regresi',
    keywordsEn: 'CSR; corporate image; social responsibility; regression analysis',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Perancangan Smart Home System Berbasis Internet of Things',
    titleEn: 'Smart Home System Design Based on Internet of Things',
    abstract: 'Penelitian ini merancang sistem smart home menggunakan teknologi IoT untuk meningkatkan efisiensi energi rumah tangga.',
    abstractEn: 'This research designs a smart home system using IoT technology to increase household energy efficiency.',
    keywords: 'smart home; IoT; efisiensi energi; otomasi',
    keywordsEn: 'smart home; IoT; energy efficiency; automation',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Analisis Dampak Pandemi COVID-19 Terhadap Sektor Pariwisata Indonesia',
    titleEn: 'Analysis of COVID-19 Pandemic Impact on Indonesian Tourism Sector',
    abstract: 'Penelitian ini menganalisis dampak pandemi COVID-19 terhadap sektor pariwisata Indonesia menggunakan analisis deskriptif.',
    abstractEn: 'This research analyzes the impact of the COVID-19 pandemic on the Indonesian tourism sector using descriptive analysis.',
    keywords: 'COVID-19; pariwisata; dampak ekonomi; analisis deskriptif',
    keywordsEn: 'COVID-19; tourism; economic impact; descriptive analysis',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Implementasi Blockchain untuk Sistem Voting Elektronik yang Aman',
    titleEn: 'Blockchain Implementation for Secure Electronic Voting Systems',
    abstract: 'Penelitian ini mengimplementasikan teknologi blockchain untuk membangun sistem e-voting yang aman dan transparan.',
    abstractEn: 'This research implements blockchain technology to build a secure and transparent e-voting system.',
    keywords: 'blockchain; e-voting; keamanan; desentralisasi',
    keywordsEn: 'blockchain; e-voting; security; decentralization',
    method: ResearchMethod.QUANTITATIVE,
  },
  {
    title: 'Analisis Kelayakan Bisnis Startup Digital di Indonesia',
    titleEn: 'Business Feasibility Analysis of Digital Startups in Indonesia',
    abstract: 'Studi ini menganalisis kelayakan bisnis startup digital menggunakan metode analisis finansial dan market research.',
    abstractEn: 'This study analyzes the business feasibility of digital startups using financial analysis and market research methods.',
    keywords: 'startup; kelayakan bisnis; analisis finansial; digital',
    keywordsEn: 'startup; business feasibility; financial analysis; digital',
    method: ResearchMethod.MIX_METHOD,
  },
  {
    title: 'Penerapan Teknologi Augmented Reality dalam Pembelajaran Interaktif',
    titleEn: 'Application of Augmented Reality Technology in Interactive Learning',
    abstract: 'Penelitian ini menerapkan teknologi AR untuk meningkatkan efektivitas pembelajaran interaktif di pendidikan dasar.',
    abstractEn: 'This research applies AR technology to increase the effectiveness of interactive learning in primary education.',
    keywords: 'augmented reality; pembelajaran; teknologi pendidikan; interaktif',
    keywordsEn: 'augmented reality; learning; educational technology; interactive',
    method: ResearchMethod.QUANTITATIVE,
  },
];

// Student names for thesis authors
const studentNames = [
  'Ahmad Fauzi', 'Siti Nurhaliza', 'Budi Santoso', 'Dewi Lestari', 'Eko Prasetyo',
  'Fitri Handayani', 'Gunawan Wibowo', 'Hana Safitri', 'Indra Kusuma', 'Joko Widodo',
  'Kartika Sari', 'Lukman Hakim', 'Maya Angelina', 'Nur Hidayat', 'Oktavia Putri',
  'Pandu Pratama', 'Qory Rahmawati', 'Rizki Ramadhan', 'Silvi Nurjannah', 'Taufik Rahman',
  'Umi Kalsum', 'Vina Permata', 'Wahyu Setiawan', 'Xena Kartini', 'Yoga Aditya',
  'Zahra Amalia', 'Arif Budiman', 'Bella Oktaviani', 'Citra Dewi', 'Dimas Prasetyo',
  'Elsa Puspita', 'Farhan Maulana', 'Gita Savitri', 'Hendra Wijaya', 'Ika Rahayu',
  'Johan Saputra', 'Karina Salsabila', 'Lutfi Hakim', 'Mega Wulandari', 'Nanda Pratiwi',
  'Oscar Ramadan', 'Putri Maharani', 'Qomari Ahmad', 'Rina Anggraini', 'Surya Pratama',
  'Tania Rahma', 'Umar Bakri', 'Vivi Lestari', 'Winda Safitri', 'Yusuf Hidayat',
  'Zainal Arifin', 'Anisa Rahmawati', 'Bayu Setiawan', 'Cici Permatasari', 'Doni Irawan',
  'Eka Fitriani', 'Farid Hakim', 'Gina Puspita', 'Hadi Nugroho', 'Intan Permata',
  'Jihan Nur', 'Kemal Fahmi', 'Lilis Suryani', 'Muhammad Rizki', 'Nadya Putri',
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

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

async function main() {
  console.log('Seeding database with enhanced realistic data...');

  // Clean existing data
  console.log('Cleaning existing data...');
  await prisma.statisticsLog.deleteMany();
  await prisma.thesisFile.deleteMany();
  await prisma.thesis.deleteMany();
  await prisma.lecturer.deleteMany();
  await prisma.department.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.user.deleteMany();

  // Create faculties
  console.log('Creating faculties...');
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

  // Create lecturers
  console.log('Creating lecturers...');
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

  // Create users
  console.log('Creating users...');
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
  for (let i = 1; i <= 20; i += 1) {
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

  // Create theses
  console.log('Creating theses...');
  const startDate = new Date('2020-01-01');
  const endDate = new Date('2024-12-31');
  const thesisFileTypes = [
    ThesisFileType.COVER,
    ThesisFileType.CHAPTER_1,
    ThesisFileType.CHAPTER_2,
    ThesisFileType.CHAPTER_3,
    ThesisFileType.CHAPTER_4,
    ThesisFileType.CHAPTER_5,
    ThesisFileType.BIBLIOGRAPHY,
  ];

  // Create 60 theses with varied data
  for (let i = 0; i < 60; i += 1) {
    const thesisData = thesisTitles[i % thesisTitles.length];
    const studentName = studentNames[i % studentNames.length];
    const graduationYear = 2020 + (i % 5); // 2020-2024
    const studentId = `${graduationYear}${String(10000 + i).slice(1)}`;

    const department = departments[i % departments.length];
    const submitter = studentUsers[i % studentUsers.length];

    // Assign advisors and examiners
    const advisor1 = lecturers[(i * 2) % lecturers.length];
    const advisor2 = lecturers[(i * 2 + 1) % lecturers.length];
    const examiner1 = lecturers[(i * 3) % lecturers.length];
    const examiner2 = lecturers[(i * 3 + 2) % lecturers.length];
    const examiner3 = lecturers[(i * 3 + 4) % lecturers.length];

    // Vary thesis status (most approved, some pending/draft for testing)
    let status = ThesisStatus.APPROVED;
    let publishedAt = randomDate(new Date(`${graduationYear}-06-01`), new Date(`${graduationYear}-12-31`));
    let reviewedAt = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 7);
    let submittedAt = new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 30);

    if (i >= 55) {
      status = ThesisStatus.PENDING;
      publishedAt = null;
      reviewedAt = null;
      submittedAt = new Date();
    } else if (i >= 58) {
      status = ThesisStatus.DRAFT;
      publishedAt = null;
      reviewedAt = null;
      submittedAt = new Date();
    }

    // Vary view and download counts
    const baseViews = 50 + Math.floor(Math.random() * 300);
    const baseDownloads = Math.floor(baseViews * (0.3 + Math.random() * 0.4));

    const defenseDate = status === ThesisStatus.APPROVED
      ? new Date(publishedAt.getTime() - 1000 * 60 * 60 * 24 * 14)
      : null;

    const thesis = await prisma.thesis.create({
      data: {
        title: thesisData.title,
        titleEn: thesisData.titleEn,
        authorName: studentName,
        studentId,
        graduationYear,
        defenseDate,
        abstractId: thesisData.abstract,
        abstractEn: thesisData.abstractEn,
        keywords: thesisData.keywords,
        keywordsEn: thesisData.keywordsEn,
        researchMethod: thesisData.method,
        status,
        submittedAt,
        reviewedAt,
        publishedAt,
        reviewerNotes: status === ThesisStatus.APPROVED ? 'Approved after committee review.' : null,
        viewCount: status === ThesisStatus.APPROVED ? baseViews : 0,
        downloadCount: status === ThesisStatus.APPROVED ? baseDownloads : 0,
        department: { connect: { id: department.id } },
        submitter: { connect: { id: submitter.id } },
        reviewer: status !== ThesisStatus.DRAFT ? { connect: { id: adminUser.id } } : undefined,
        advisor1: { connect: { id: advisor1.id } },
        advisor2: { connect: { id: advisor2.id } },
        examiner1: { connect: { id: examiner1.id } },
        examiner2: { connect: { id: examiner2.id } },
        examiner3: { connect: { id: examiner3.id } },
      },
    });

    // Create thesis files
    if (status === ThesisStatus.APPROVED) {
      const filesData = thesisFileTypes.map((fileType, index) => ({
        thesis: { connect: { id: thesis.id } },
        fileType,
        filename: `${fileType.toLowerCase()}-${thesis.id}.pdf`,
        originalFilename: `${fileType.toLowerCase()}-original.pdf`,
        filePath: `public/uploads/theses/${thesis.id}/${fileType.toLowerCase()}.pdf`,
        fileSize: 1024 * (200 + Math.floor(Math.random() * 300)),
        mimeType: 'application/pdf',
        checksum: null,
        accessLevel: FileAccessLevel.PUBLIC,
        sequenceOrder: index + 1,
      }));

      for (const fileData of filesData) {
        await prisma.thesisFile.create({ data: fileData });
      }
    }

    if ((i + 1) % 10 === 0) {
      console.log(`Created ${i + 1} theses...`);
    }
  }

  console.log('\n✅ Seeding finished successfully!');
  console.log(`\nSummary:`);
  console.log(`- Faculties: ${facultiesData.length}`);
  console.log(`- Departments: ${departments.length}`);
  console.log(`- Lecturers: ${lecturers.length}`);
  console.log(`- Users: ${studentUsers.length + 2}`);
  console.log(`- Theses: 60 (55 approved, 3 pending, 2 draft)`);
  console.log(`\nLogin credentials:`);
  console.log(`- Super Admin: superadmin / admin123`);
  console.log(`- Admin: admin / admin123`);
  console.log(`- Users: user1-user20 / student123`);
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
