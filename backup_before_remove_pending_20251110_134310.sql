--
-- PostgreSQL database dump
--

\restrict VzIzacYXWDdhpvSdgDHugTMOw9OacIZwRpT4RX5exnZcZxFiBIA8BWooiuJ6v2g

-- Dumped from database version 15.14 (Debian 15.14-1.pgdg13+1)
-- Dumped by pg_dump version 15.14 (Debian 15.14-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: postgres
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO postgres;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: postgres
--

COMMENT ON SCHEMA public IS '';


--
-- Name: FileAccessLevel; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."FileAccessLevel" AS ENUM (
    'PUBLIC',
    'EMBARGOED',
    'RESTRICTED'
);


ALTER TYPE public."FileAccessLevel" OWNER TO postgres;

--
-- Name: ResearchMethod; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ResearchMethod" AS ENUM (
    'QUALITATIVE',
    'QUANTITATIVE',
    'MIX_METHOD',
    'OTHER'
);


ALTER TYPE public."ResearchMethod" OWNER TO postgres;

--
-- Name: StatisticEventType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."StatisticEventType" AS ENUM (
    'VIEW',
    'DOWNLOAD',
    'METADATA_EXPORT'
);


ALTER TYPE public."StatisticEventType" OWNER TO postgres;

--
-- Name: ThesisFileType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ThesisFileType" AS ENUM (
    'COVER',
    'CHAPTER_1',
    'CHAPTER_2',
    'CHAPTER_3',
    'CHAPTER_4',
    'CHAPTER_5',
    'BIBLIOGRAPHY',
    'APPENDIX',
    'OTHER'
);


ALTER TYPE public."ThesisFileType" OWNER TO postgres;

--
-- Name: ThesisStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ThesisStatus" AS ENUM (
    'DRAFT',
    'PENDING',
    'APPROVED',
    'REJECTED'
);


ALTER TYPE public."ThesisStatus" OWNER TO postgres;

--
-- Name: UserRole; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."UserRole" AS ENUM (
    'SUPER_ADMIN',
    'ADMIN'
);


ALTER TYPE public."UserRole" OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO postgres;

--
-- Name: departments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.departments (
    id text NOT NULL,
    "facultyId" text NOT NULL,
    name text NOT NULL,
    "nameEn" text,
    code text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.departments OWNER TO postgres;

--
-- Name: faculties; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.faculties (
    id text NOT NULL,
    name text NOT NULL,
    "nameEn" text,
    code text NOT NULL,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.faculties OWNER TO postgres;

--
-- Name: lecturers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.lecturers (
    id text NOT NULL,
    nidn text,
    name text NOT NULL,
    email text,
    "departmentId" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "displayName" text NOT NULL
);


ALTER TABLE public.lecturers OWNER TO postgres;

--
-- Name: services; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.services (
    id text NOT NULL,
    title text NOT NULL,
    slug text NOT NULL,
    content text NOT NULL,
    "externalLink" text,
    "displayOrder" integer DEFAULT 0 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.services OWNER TO postgres;

--
-- Name: statistics_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.statistics_logs (
    id text NOT NULL,
    "thesisId" text NOT NULL,
    "fileId" text,
    "eventType" public."StatisticEventType" NOT NULL,
    "ipHash" text,
    "userAgent" text,
    referer text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.statistics_logs OWNER TO postgres;

--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.system_settings (
    id text NOT NULL,
    "settingKey" text NOT NULL,
    "settingValue" text NOT NULL,
    "settingType" text NOT NULL,
    description text,
    "updatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.system_settings OWNER TO postgres;

--
-- Name: theses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.theses (
    id text NOT NULL,
    "departmentId" text NOT NULL,
    "submitterId" text NOT NULL,
    status public."ThesisStatus" DEFAULT 'DRAFT'::public."ThesisStatus" NOT NULL,
    "submittedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "reviewedAt" timestamp(3) without time zone,
    "reviewedById" text,
    "reviewerNotes" text,
    title text NOT NULL,
    "titleEn" text,
    "authorName" text NOT NULL,
    "studentId" text NOT NULL,
    "graduationYear" integer,
    "defenseDate" timestamp(3) without time zone,
    "abstractId" text,
    "abstractEn" text,
    keywords text,
    "keywordsEn" text,
    "advisor1Id" text,
    "advisor2Id" text,
    "examiner1Id" text,
    "examiner2Id" text,
    "examiner3Id" text,
    "viewCount" integer DEFAULT 0 NOT NULL,
    "downloadCount" integer DEFAULT 0 NOT NULL,
    "publishedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "researchMethod" public."ResearchMethod"
);


ALTER TABLE public.theses OWNER TO postgres;

--
-- Name: thesis_files; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.thesis_files (
    id text NOT NULL,
    "thesisId" text NOT NULL,
    "fileType" public."ThesisFileType" NOT NULL,
    filename text,
    "originalFilename" text,
    "filePath" text,
    "fileSize" integer,
    "mimeType" text,
    checksum text,
    "accessLevel" public."FileAccessLevel" DEFAULT 'PUBLIC'::public."FileAccessLevel" NOT NULL,
    "embargoUntil" timestamp(3) without time zone,
    "embargoReason" text,
    "downloadCount" integer DEFAULT 0 NOT NULL,
    "sequenceOrder" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "externalUrl" text,
    "isExternal" boolean DEFAULT false NOT NULL,
    label text DEFAULT 'Document'::text NOT NULL
);


ALTER TABLE public.thesis_files OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id text NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    role public."UserRole" NOT NULL,
    name text NOT NULL,
    email text,
    "isActive" boolean DEFAULT true NOT NULL,
    "lastLogin" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
b93ee254-edb1-4ef4-b887-72118c139168	be06a9bd9ac34a4b628abc04af1184482d16156762595ac0251f6c6e1acbebe9	2025-11-06 01:09:08.396587+00	20251030031107_init	\N	\N	2025-11-06 01:09:08.124771+00	1
487be0d4-a22a-4da2-bc3b-fbd10e83e9b7	94d9c31458ad6e69135e857ac529b9c9c49d54c818ba49e97785b2d02ccddeb3	2025-11-06 01:09:08.425644+00	20251101024751_add_research_method	\N	\N	2025-11-06 01:09:08.401209+00	1
852f6a02-13b1-42ce-b5f0-6130199c0cbf	3dbfcc25c9d90c47f4c3ad5df33ae9e2aeb5e6249dc504af4f41bb3512f1281f	2025-11-06 01:09:08.444776+00	20251103023334_20251101024751_add_research_method	\N	\N	2025-11-06 01:09:08.430416+00	1
02578b2d-85d0-49ee-9f8e-568382dd2794	811384e13e44828489c269d061cd19344beb2b48feac65cc40574c593fbf94b9	2025-11-06 01:09:08.464386+00	20251105015838_add_super_admin_role	\N	\N	2025-11-06 01:09:08.448575+00	1
d7a0dd36-6366-4cfc-9a6e-dcf5d1ffd8ee	61ad6ec7592ed89bbdd8d3005fa28f08885829d4e7257e6c0cbe3d2c1ae159df	2025-11-06 01:09:08.509697+00	20251106005341_remove_student_role_completely	\N	\N	2025-11-06 01:09:08.469639+00	1
5bb4823d-69a0-460d-b4ef-692732bbc62e	e4c7b4e264dc7b634bd786463ca3bd890dbdd19bf69b3efd5b8cecf2807e02d7	2025-11-08 03:14:23.570906+00	20251108031339_add_display_name_to_lecturers	\N	\N	2025-11-08 03:14:23.511925+00	1
3d7f0534-d5d4-46dc-8019-a950a3ac2b29	174788da07f31ba3178b248a3b326ae9a0c5bf5898a23042798800be612c28bc	2025-11-10 03:51:46.665035+00	20251110034615_add_services_table	\N	\N	2025-11-10 03:51:46.603119+00	1
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.departments (id, "facultyId", name, "nameEn", code, "isActive", "createdAt", "updatedAt") FROM stdin;
cmhopfjgn0001wqujhoqar9dm	cmhopfjgd0000wqujkgzfjhsg	Ilmu Komunikasi (Public Relations)	Communication Science (Public Relations)	FKOMINFO-PR	t	2025-11-07 10:20:13.511	2025-11-07 10:20:13.511
cmhopfjh40002wquj209k5syi	cmhopfjgd0000wqujkgzfjhsg	Ilmu Komunikasi (Jurnalistik)	Communication Science (Journalism)	FKOMINFO-JR	t	2025-11-07 10:20:13.528	2025-11-07 10:20:13.528
\.


--
-- Data for Name: faculties; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.faculties (id, name, "nameEn", code, description, "isActive", "createdAt", "updatedAt") FROM stdin;
cmhopfjgd0000wqujkgzfjhsg	Fakultas Komunikasi dan Informasi	Faculty of Communication and Information	FKOMINFO	Fakultas yang menyelenggarakan pendidikan dalam bidang komunikasi dan informasi.	t	2025-11-07 10:20:13.501	2025-11-07 10:20:13.501
\.


--
-- Data for Name: lecturers; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.lecturers (id, nidn, name, email, "departmentId", "isActive", "createdAt", "updatedAt", "displayName") FROM stdin;
cmhopfjhd0003wqujzegthxfv	0520680950	Hendrawan, Heri	hendrawan-heri@uniga.ac.id	cmhopfjgn0001wqujhoqar9dm	t	2025-11-07 10:20:13.538	2025-11-07 10:20:13.538	Heri Hendrawan
cmhopfjhs0004wqujrlwnesop	5490337025	Marlina, Neneng C	marlina-nenengc@uniga.ac.id	cmhopfjh40002wquj209k5syi	t	2025-11-07 10:20:13.552	2025-11-07 10:20:13.552	Neneng C Marlina
cmhopfji20005wquj1oavfebv	5091425586	Salamah, Ummu	salamah-ummu@uniga.ac.id	cmhopfjgn0001wqujhoqar9dm	t	2025-11-07 10:20:13.563	2025-11-07 10:20:13.563	Ummu Salamah
cmhopfjia0006wqujl7wh5td2	6997010583	Dewi, Rosanti Utami	dewi-rosantiutami@uniga.ac.id	cmhopfjh40002wquj209k5syi	t	2025-11-07 10:20:13.57	2025-11-07 10:20:13.57	Rosanti Utami Dewi
cmhopfjik0007wqujgiwctioq	3154716890	Adnan, IIs Zilfah	adnan-iiszilfah@uniga.ac.id	cmhopfjgn0001wqujhoqar9dm	t	2025-11-07 10:20:13.58	2025-11-07 10:20:13.58	IIs Zilfah Adnan
cmhopfjis0008wqujwu84f09d	8349692167	Nurhadi, Zikri Fachrul	nurhadi-zikrifachrul@uniga.ac.id	cmhopfjh40002wquj209k5syi	t	2025-11-07 10:20:13.588	2025-11-07 10:20:13.588	Zikri Fachrul Nurhadi
cmhopfjj10009wquj0kqeoxdg	2701221606	Mujianto, Haryadi	mujianto-haryadi@uniga.ac.id	cmhopfjgn0001wqujhoqar9dm	t	2025-11-07 10:20:13.598	2025-11-07 10:20:13.598	Haryadi Mujianto
cmhopfjj9000awqujvwuofywh	9439596923	Hermawandi, Yandi	hermawandi-yandi@uniga.ac.id	cmhopfjh40002wquj209k5syi	t	2025-11-07 10:20:13.606	2025-11-07 10:20:13.606	Yandi Hermawandi
cmhopfjji000bwqujy0qf42mr	2814532282	Raturahmi, Leadya	raturahmi-leadya@uniga.ac.id	cmhopfjgn0001wqujhoqar9dm	t	2025-11-07 10:20:13.614	2025-11-07 10:20:13.614	Leadya Raturahmi
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.services (id, title, slug, content, "externalLink", "displayOrder", "isActive", "createdAt", "updatedAt") FROM stdin;
cmhsnjqy200005xkf8p2obzhm	Turnitin	turnitin	<p>siudhaugduagbuwq</p><p>niashfiashfiashgbf</p><p>nusdhfusdgfug</p><p>http://localhost:3000/services</p>	\N	0	t	2025-11-10 04:38:35.304	2025-11-10 04:38:35.304
cmhsnxpfp0000al47vqxsz98y	Pengumpulan Skripsi	pengumpulan-skripsi	<p>dsdassdsad sa fdasfsaf safdsafaffdf</p>	http://localhost:3000/services/turnitin	1	t	2025-11-10 04:49:26.533	2025-11-10 04:50:03.585
\.


--
-- Data for Name: statistics_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.statistics_logs (id, "thesisId", "fileId", "eventType", "ipHash", "userAgent", referer, "createdAt") FROM stdin;
cmhpklyuz0002gikvay141w8e	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 00:53:01.499
cmhpko3ur0005gikvku5us9qx	cmhopfjm0000ewqujze73nr8a	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 00:54:41.283
cmhpkrey70007gikvd66jpfaf	cmhopfjm0000ewqujze73nr8a	\N	METADATA_EXPORT	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 00:57:15.632
cmhpmu9ar0002pn2zfsosg092	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:55:27.507
cmhpnf8co0002mvrugzgckkto	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:11:46.056
cmhpo381n000212jkq4f51css	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:30:25.403
cmhponzie0002buc2m02oqxdz	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:46:34.119
cmhpoo5rt0005buc2h1fmaizl	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:46:42.234
cmhpoo7y60008buc2wzbm0f3i	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:46:45.054
cmhpoob00000bbuc2rkkef3nj	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:46:49.008
cmhpoq9f0000ebuc2off46yod	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:48:20.268
cmhpp1ak90005108bvgz2iaeo	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:56:54.97
cmhpq0g65000213p6dmzzpl2a	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 03:24:15.198
cmhq0vcmn000211a0spxqeycw	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 08:28:13.104
cmhsh2ma80002tqgy86wuecjs	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-10 01:37:18.416
cmhsm67hp0002af0xlulnjnjb	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-10 04:00:03.949
cmhopfw340002u5rnx41uc94t	cmhopfk65001ywqujhzpqz8ob	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-07 10:20:29.872
cmhpmcv0h0002o36tx1vubf2f	cmhopfjm0000ewqujze73nr8a	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:41:55.841
cmhpmdbel0005o36t2o5znmpy	cmhopfjm0000ewqujze73nr8a	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:42:17.085
cmhpmekaf0008o36t9duyuepk	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:43:15.255
cmhpn2wx70002tcvkcr9jp9dk	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:02:11.371
cmhpng37r0005mvrulghvzssr	cmhopfk65001ywqujhzpqz8ob	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:12:26.056
cmhpo6try0002rmrld6siks5h	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:33:13.534
cmhpor4f50002uoa7fdhlqyi3	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:49:00.449
cmhpp1jy70008108bpxzkupn1	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:57:07.136
cmhpp1njp000b108bco4niko7	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:57:11.798
cmhpp1oum000e108bpefk607o	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:57:13.486
cmhpp1qng000h108bh9aub6mh	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:57:15.821
cmhpp4utr000k108bda5id3ig	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:59:41.199
cmhpqdtei00027ft245ass305	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 03:34:38.874
cmhsjxgql0002xjyq38zs1z6j	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-10 02:57:16.798
cmhoph7kf0005u5rn1iw70eb7	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-07 10:21:31.407
cmhpmlrk20002c6i6l09nrnfg	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:48:51.266
cmhpncxyz0005tcvk2chht7vs	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:09:59.291
cmhpniviq0008mvruohu247zv	cmhopfk65001ywqujhzpqz8ob	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:14:36.05
cmhpoex3n0002hbppoakotulh	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:39:31.091
cmhporhne0005uoa7deronjaq	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:49:17.594
cmhpp8bls0002118u2gv85xm2	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 03:02:22.913
cmhpqtagj00057ft2g8uojqwh	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 03:46:40.82
cmhpqtu8c000f7ft2ct1ebcwg	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 03:47:06.445
cmhskiq5300027ks82g4myaif	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-10 03:13:48.759
cmhopp4qp0008u5rn5puh42v2	cmhopfjok000mwqujl3t668en	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-07 10:27:40.992
cmhpmpa4h00026uzrwk6qv7wu	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:35.298
cmhpmphyz00056uzrgzlbmnim	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:45.467
cmhpmpirx00086uzr1i1ckelv	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:46.51
cmhpmpj6o000b6uzrc68vq1p4	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:47.041
cmhpmpjls000e6uzrxg2y67aq	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:47.585
cmhpmpjzl000h6uzr2sbvnu6b	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:48.081
cmhpmpkcg000k6uzro4xhflb5	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:48.544
cmhpmpkpd000n6uzrn6yyerpj	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:49.009
cmhpmpl2v000q6uzr5b2tgcuz	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:49.495
cmhpmplg6000t6uzr6rudunn5	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:49.974
cmhpmpltk000w6uzrwvg5dd4y	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:50.456
cmhpmpm7k000z6uzrz7z819b9	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 01:51:50.96
cmhpndap20002dfqmfle1zt4d	cmhopfjqo000uwquj1rkez7f5	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:10:15.783
cmhpno34i000hmvrub082ijad	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:18:39.187
cmhpnoln9000kmvrukcdhfzi7	cmhpnl9dj000amvrutd5pix86	cmhpnlp39000cmvruguqd7vyh	DOWNLOAD	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:19:03.19
cmhpnp9y5000nmvrusidexhxj	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:19:34.686
cmhpohvkh00024jxtamp1wcvf	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:41:49.074
cmhpoje8i00054jxt6li64uoe	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:42:59.922
cmhpovgy30002108b6f5gmn04	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 02:52:23.308
cmhppc8g2000226uk0wy5ckdr	cmhopfk0v001iwqujialhwlqt	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 03:05:25.442
cmhprqeq9000i7ft2ojwaovw3	cmhopfjm0000ewqujze73nr8a	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36	\N	2025-11-08 04:12:26.001
cmhskudkx000210qwr369a5yo	cmhpnl9dj000amvrutd5pix86	\N	VIEW	879511da8d6d5c8ec4add889192c4eac24770e99422df765c9a15ba8372a7693	Mozilla/5.0 (Linux; Android 8.0.0; SM-G955U Build/R16NW) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36	\N	2025-11-10 03:22:52.353
\.


--
-- Data for Name: system_settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.system_settings (id, "settingKey", "settingValue", "settingType", description, "updatedAt") FROM stdin;
cmho8c3rk0003kptp0v2czr0p	branding.universityName	FKOMINFO	STRING	\N	2025-11-07 02:21:39.725
cmho8c3rk0004kptpjvufvoxk	branding.motto	Discover groundbreaking research across every faculty.	STRING	\N	2025-11-07 02:21:39.725
cmho8c3rk0005kptpl3wd5pra	branding.heroSubheading	Explore approved theses, monitor trending research, and dive into scholarly works through a modern discovery experience.	STRING	\N	2025-11-07 02:21:39.725
cmho8c3rk0006kptpbgacm0y8	branding.logoPath	uploads/branding/logo-1762482099711.png	STRING	\N	2025-11-07 02:21:39.725
cmho8c3rl0007kptpzod393ah	branding.logoMime	image/png	STRING	\N	2025-11-07 02:21:39.725
cmhoagbre000094ca2yv48rog	about.heading	About the University Thesis Repository	STRING	\N	2025-11-07 03:20:55.933
cmhoagbrl000194ca1urgapoo	about.content	The University Thesis Repository is maintained by the central library to preserve, index, and distribute scholarly works produced by our students and faculty. The service curates approved theses, facilitates discovery through advanced search, and offers on-site assistance for research consultations. Library staff ensure that every submission follows institutional guidelines and remains accessible to the academic community. Gusnaldi	STRING	\N	2025-11-07 03:20:55.933
cmhoagbrl000294ca9fthy4j4	about.services	["Preserving and indexing approved theses across all faculties.","Providing advanced search, browse, and analytics tools for discovery.","Supporting students and faculty with submission guidance and consultations.","Gusnaldi"]	STRING	\N	2025-11-07 03:20:55.933
cmhoc0cc40000vaf2rj1r4vkc	contact.heading	University Library Contact Center	STRING	\N	2025-11-08 03:47:04.498
cmhoc0cc70001vaf2l6ulrqbr	contact.subheading	We are here to help with repository access, research assistance, and student services.	STRING	\N	2025-11-08 03:47:04.498
cmhoc0cc80002vaf2xlosb7or	contact.address	University Library Building\r\nJl. Akademia No. 1\r\nYogyakarta, Indonesia 55281	STRING	\N	2025-11-08 03:47:04.499
cmhoc0cc80003vaf27anb432g	contact.phone	+62 274 1234 567	STRING	\N	2025-11-08 03:47:04.499
cmhoc0cc80004vaf2pj8j4fs4	contact.email	library@university.edu.garut	STRING	\N	2025-11-08 03:47:04.499
cmhoc0cc90005vaf2gmivjdq1	contact.hours	Monday – Friday\r\n08:00 – 16:00	STRING	\N	2025-11-08 03:47:04.499
cmhoc0cc90006vaf2g44nmqrh	contact.mapUrl	https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1110.7938700744403!2d107.88173348071457!3d-7.192897694535248!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2e68b1f577f4e69d%3A0x62a08a53257f2a0d!2sFakultas%20Komunikasi%20Dan%20Informasi%20Universitas%20Garut%20(%20FKOMINFO%20UNIGA%20)!5e0!3m2!1sid!2sid!4v1762488237889!5m2!1sid!2sid	STRING	\N	2025-11-08 03:47:04.5
\.


--
-- Data for Name: theses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.theses (id, "departmentId", "submitterId", status, "submittedAt", "reviewedAt", "reviewedById", "reviewerNotes", title, "titleEn", "authorName", "studentId", "graduationYear", "defenseDate", "abstractId", "abstractEn", keywords, "keywordsEn", "advisor1Id", "advisor2Id", "examiner1Id", "examiner2Id", "examiner3Id", "viewCount", "downloadCount", "publishedAt", "createdAt", "updatedAt", "researchMethod") FROM stdin;
cmhopfjsr0012wqujtt0mromu	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2014-06-15 00:00:00	2014-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Aktivitas Employee Relations dalam Membina Hubungan Karyawan pada MQTV Bandung : studi Deskriptif Kualitatif pada MQTV Bandung	Employee Relations Activities in Building Employee Relationships at MQTV Bandung: A Descriptive Qualitative Study at MQTV Bandung	Yadin Saepul Rahman	2402710089	2014	2014-07-01 00:00:00	Penelitian ini mendeskripsikan aktivitas employee relations dalam membina hubungan karyawan di MQTV Bandung menggunakan teori sistem sosial dari Katz dan Kahn. Studi kualitatif ini menganalisis strategi komunikasi internal dan program-program yang diterapkan untuk meningkatkan engagement karyawan.	This study describes employee relations activities in building employee relationships at MQTV Bandung using Katz and Kahn's social systems theory. This qualitative study analyzes internal communication strategies and programs implemented to increase employee engagement.	employee relations, komunikasi internal, MQTV, sistem sosial, engagement karyawan	employee relations, internal communication, MQTV, social systems, employee engagement	cmhopfjhs0004wqujrlwnesop	cmhopfjik0007wqujgiwctioq	cmhopfjhd0003wqujzegthxfv	cmhopfji20005wquj1oavfebv	cmhopfjik0007wqujgiwctioq	718	381	2014-07-15 00:00:00	2025-11-07 10:20:13.947	2025-11-07 10:20:13.947	QUANTITATIVE
cmhopfjuu001awqujlt5dvkg9	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2018-06-15 00:00:00	2018-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Aktivitas Komunikasi dalam Ziarah Kubur: Studi Etnografi Aktivitas Komunikasi dalam tradisi Ziarah Kubur Makam Eyang Dalem Arif Muhammad di Kampung Pulo, Leles, Garut	Communication Activities in Cemetery Pilgrimage: Ethnographic Study of Communication Activities in Cemetery Pilgrimage Tradition of Eyang Dalem Arif Muhammad Tomb in Kampung Pulo, Leles, Garut	Henry Septian	2402714107	2018	2018-07-01 00:00:00	Studi etnografi ini mengkaji aktivitas komunikasi dalam tradisi ziarah kubur di makam Eyang Dalem Arif Muhammad, Kampung Pulo, Garut. Menggunakan pendekatan etnografi komunikasi Hymes, penelitian ini mengungkap pola komunikasi ritual, makna simbolik, dan fungsi sosial-budaya dari tradisi ziarah dalam masyarakat Sunda.	This ethnographic study examines communication activities in cemetery pilgrimage traditions at Eyang Dalem Arif Muhammad tomb, Kampung Pulo, Garut. Using Hymes' communication ethnography approach, this research reveals ritual communication patterns, symbolic meanings, and socio-cultural functions of pilgrimage traditions in Sundanese society.	etnografi komunikasi, ziarah kubur, tradisi Sunda, komunikasi ritual, budaya lokal	communication ethnography, cemetery pilgrimage, Sundanese tradition, ritual communication, local culture	cmhopfji20005wquj1oavfebv	cmhopfjis0008wqujwu84f09d	cmhopfjia0006wqujl7wh5td2	cmhopfjis0008wqujwu84f09d	cmhopfjj9000awqujvwuofywh	417	205	2018-07-15 00:00:00	2025-11-07 10:20:14.022	2025-11-07 10:20:14.022	QUALITATIVE
cmhopfjm0000ewqujze73nr8a	cmhopfjh40002wquj209k5syi	cmhopfjlv000dwqujw79n73cm	APPROVED	2018-06-15 00:00:00	2018-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	"Bad News is Good News" pada Jurnalisme Televisi : Studi Dekriptif Kualitatif Tentang Pemberitaan "Bad News is Good News" pada iNews TV Bandung	"Bad News is Good News" in Television Journalism: A Descriptive Qualitative Study on "Bad News is Good News" Coverage on iNews TV Bandung	Dwi Cahya Suiatna	2402714127	2018	2018-07-01 00:00:00	Penelitian ini menganalisis fenomena "bad news is good news" dalam jurnalisme televisi, khususnya pada pemberitaan iNews TV Bandung. Studi ini menggunakan pendekatan kualitatif deskriptif dengan teori 9 elemen berita dari Kovach dan Rosenstiel untuk mengungkap bagaimana berita negatif mendominasi tayangan dan implikasinya terhadap kualitas jurnalisme.	This study analyzes the "bad news is good news" phenomenon in television journalism, specifically in iNews TV Bandung coverage. Using a descriptive qualitative approach with Kovach and Rosenstiel's 9 elements of news theory, it reveals how negative news dominates broadcasts and its implications for journalism quality.	jurnalisme televisi, bad news, iNews TV, kualitas berita, media massa	television journalism, bad news, iNews TV, news quality, mass media	cmhopfjhd0003wqujzegthxfv	cmhopfjhs0004wqujrlwnesop	cmhopfjhd0003wqujzegthxfv	cmhopfji20005wquj1oavfebv	cmhopfjik0007wqujgiwctioq	545	300	2018-07-15 00:00:00	2025-11-07 10:20:13.704	2025-11-08 04:12:25.998	QUALITATIVE
cmhopfjqo000uwquj1rkez7f5	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2019-06-15 00:00:00	2019-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Acara Tradisi Korps Pedang Pora Pada Pernikahan Perwira TNI Angkatan Darat : Studi Etnografi Komunikasi dalam Acara Pernikahan Perwira TNI di Yonif Raider 303/SSM	Pedang Pora Corps Tradition Ceremony at Army Officers' Weddings: Communication Ethnography Study at TNI Officers' Weddings at Yonif Raider 303/SSM	Ubu Ubaeduloh	2402713055	2019	2019-07-01 00:00:00	Penelitian etnografi komunikasi ini mengkaji tradisi korps pedang pora dalam pernikahan perwira TNI AD di Yonif Raider 303/SSM. Menggunakan teori etnografi komunikasi Hymes, studi ini mengungkap makna simbolik dan fungsi komunikasi dalam ritual militer yang kaya akan nilai-nilai kebangsaan.	This communication ethnography research examines the pedang pora corps tradition in Army officers' weddings at Yonif Raider 303/SSM. Using Hymes' communication ethnography theory, this study reveals symbolic meanings and communication functions in military rituals rich with national values.	etnografi komunikasi, tradisi militer, pedang pora, pernikahan TNI, ritual	communication ethnography, military tradition, pedang pora, military wedding, ritual	cmhopfji20005wquj1oavfebv	cmhopfjia0006wqujl7wh5td2	cmhopfjj10009wquj0kqeoxdg	cmhopfjji000bwqujy0qf42mr	cmhopfjhs0004wqujrlwnesop	476	242	2019-07-15 00:00:00	2025-11-07 10:20:13.872	2025-11-08 02:11:46.053	QUALITATIVE
cmhopfk2w001qwqujw8lhbkj5	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2018-06-15 00:00:00	2018-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Analisis Dramaturgi Kampanye Politik Calon Bupati dan Wakil Bupati Garut Melalui Media Sosial Instagram : Analisis Dramaturgi Kampanye Politik Calon Pasangan Rudy - Helmi Melalui Media Sosial Instagram di Pemilihan Bupati dan Wakil Bupati Periode 2018 - 2023	Dramaturgical Analysis of Political Campaign of Regent and Vice Regent Candidates of Garut Through Instagram Social Media: Dramaturgical Analysis of Rudy-Helmi Candidate Pair Political Campaign Through Instagram in Regent and Vice Regent Election Period 2018-2023	Razhip Alia Fahri Rozan	2402714103	2018	2018-07-01 00:00:00	Penelitian ini menganalisis kampanye politik pasangan calon Bupati Garut Rudy-Helmi melalui Instagram menggunakan teori dramaturgi Erving Goffman. Studi ini mengungkap strategi impression management, front stage dan back stage performance dalam kampanye digital, serta bagaimana media sosial digunakan untuk membentuk citra politik.	This study analyzes the political campaign of Garut Regent candidate pair Rudy-Helmi through Instagram using Erving Goffman's dramaturgy theory. This study reveals impression management strategies, front stage and back stage performances in digital campaigns, and how social media is used to shape political image.	dramaturgi, kampanye politik, media sosial, Instagram, komunikasi politik, Pilkada Garut	dramaturgy, political campaign, social media, Instagram, political communication, Garut local election	cmhopfjj10009wquj0kqeoxdg	cmhopfjj9000awqujvwuofywh	cmhopfjhd0003wqujzegthxfv	cmhopfji20005wquj1oavfebv	cmhopfjik0007wqujgiwctioq	539	270	2018-07-15 00:00:00	2025-11-07 10:20:14.313	2025-11-07 10:20:14.313	MIX_METHOD
cmhopfk65001ywqujhzpqz8ob	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2024-06-15 00:00:00	2024-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Analisis Fenomenologi pada Tayangan Tiutube Opra Entertainment Episode Mahatir bagi Remaja	Phenomenological Analysis of Tiutube Opra Entertainment Mahatir Episode for Teenagers	Fitri Yunitasari	2407112018	2024	2024-07-01 00:00:00	Penelitian fenomenologi ini mengkaji pengalaman remaja dalam menonton tayangan Tiutube Opra Entertainment episode Mahatir. Menggunakan pendekatan fenomenologi Schutz dan Husserl, studi ini mengungkap makna subjektif, interpretasi, dan dampak konten digital entertainment terhadap persepsi dan perilaku remaja.	This phenomenological research examines teenagers' experiences in watching Tiutube Opra Entertainment Mahatir episode. Using Schutz and Husserl's phenomenological approach, this study reveals subjective meanings, interpretations, and the impact of digital entertainment content on teenagers' perceptions and behaviors.	fenomenologi, media digital, YouTube, remaja, konten entertainment	phenomenology, digital media, YouTube, teenagers, entertainment content	cmhopfjji000bwqujy0qf42mr	cmhopfjia0006wqujl7wh5td2	cmhopfjia0006wqujl7wh5td2	cmhopfjis0008wqujwu84f09d	cmhopfjj9000awqujvwuofywh	217	118	2024-07-15 00:00:00	2025-11-07 10:20:14.429	2025-11-08 02:14:36.045	QUALITATIVE
cmhopfjok000mwqujl3t668en	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2019-06-15 00:00:00	2019-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Penggunaan #MillenialsMemilih Sebagai Media Informasi Pemilu 2019 (Studi Deskriptif Kualitatif Penggunaan #Millenialsmemilih Sebagai Media Informasi Pemilu 2019 dalam Website IDN Times)	Use of #MillenialsMemilih as Election Information Media 2019 (Descriptive Qualitative Study on #Millenialsmemilih as Election Information Media 2019 on IDN Times Website)	Intan Sari Yulianti	24071115126	2019	2019-07-01 00:00:00	Penelitian ini mengkaji penggunaan tagar #MillenialsMemilih sebagai media informasi pemilu 2019 di platform IDN Times. Dengan pendekatan kualitatif dan teori agenda setting, studi ini menganalisis bagaimana media digital membentuk opini publik generasi milenial dalam konteks pemilu.	This research examines the use of #MillenialsMemilih hashtag as election information media in 2019 on the IDN Times platform. Using a qualitative approach and agenda-setting theory, this study analyzes how digital media shapes millennial public opinion in the election context.	milenial, pemilu 2019, media digital, agenda setting, IDN Times	millennials, 2019 election, digital media, agenda setting, IDN Times	cmhopfjhd0003wqujzegthxfv	cmhopfjhs0004wqujrlwnesop	cmhopfjia0006wqujl7wh5td2	cmhopfjis0008wqujwu84f09d	cmhopfjj9000awqujvwuofywh	419	240	2019-07-15 00:00:00	2025-11-07 10:20:13.796	2025-11-07 10:27:40.984	MIX_METHOD
cmhopfk0v001iwqujialhwlqt	cmhopfjgn0001wqujhoqar9dm	cmhopfjlv000dwqujw79n73cm	APPROVED	2021-06-15 00:00:00	2021-07-08 00:00:00	cmhopfjlv000dwqujw79n73cm	Approved after committee review.	Aktivitas Public Relations dalam Mengkomunikasikan Program Pengendalian Penduduk dan Keluarga Berencana di Kecamatan Karangpawitan	Public Relations Activities in Communicating Population Control and Family Planning Programs in Karangpawitan District	Fauzi Yudia Ardiwilaga	2402714023	2021	2021-07-01 00:00:00	Penelitian ini menganalisis aktivitas public relations dalam mengkomunikasikan program pengendalian penduduk dan KB di Kecamatan Karangpawitan menggunakan model proses manajemen PR dari Cutlip, Center, dan Broom. Studi ini mengevaluasi efektivitas strategi komunikasi yang diterapkan dalam sosialisasi program pemerintah kepada masyarakat.	This research analyzes public relations activities in communicating population control and family planning programs in Karangpawitan District using Cutlip, Center, and Broom's PR management process model. This study evaluates the effectiveness of communication strategies applied in government program socialization to the community.	public relations, keluarga berencana, komunikasi kesehatan, sosialisasi program, manajemen PR	public relations, family planning, health communication, program socialization, PR management	cmhopfji20005wquj1oavfebv	cmhopfjik0007wqujgiwctioq	cmhopfjj10009wquj0kqeoxdg	cmhopfjji000bwqujy0qf42mr	cmhopfjhs0004wqujrlwnesop	315	176	2021-07-15 00:00:00	2025-11-07 10:20:14.239	2025-11-08 03:05:25.438	QUANTITATIVE
cmhpnl9dj000amvrutd5pix86	cmhopfjgn0001wqujhoqar9dm	cmhopfjlq000cwquj2k2suhzb	APPROVED	2025-11-08 02:16:27.319	2025-11-08 02:17:59.861	cmhopfjlq000cwquj2k2suhzb	\N	Konsep Diri Duta Pariwisata : Studi Deskriptif Kualitatif tentang Pasanggiri Mojang Jajaka Kabupaten Garut 2023	\N	Renisa Nur Alireza	123456	2024	\N	abcdefgh Penelitian fenomenologi ini mengkaji pengalaman remaja dalam menonton tayangan Tiutube Opra Entertainment episode Mahatir. Menggunakan pendekatan fenomenologi Schutz dan Husserl, studi ini mengungkap makna subjektif, interpretasi, dan dampak konten digital entertainment terhadap persepsi dan perilaku remaja.\r\nabcdefgh Penelitian fenomenologi ini mengkaji pengalaman remaja dalam menonton tayangan Tiutube Opra Entertainment episode Mahatir. Menggunakan pendekatan fenomenologi Schutz dan Husserl, studi ini mengungkap makna subjektif, interpretasi, dan dampak konten digital entertainment terhadap persepsi dan perilaku remaja.	abcdefgh Penelitian fenomenologi ini mengkaji pengalaman remaja dalam menonton tayangan Tiutube Opra Entertainment episode Mahatir. Menggunakan pendekatan fenomenologi Schutz dan Husserl, studi ini mengungkap makna subjektif, interpretasi, dan dampak konten digital entertainment terhadap persepsi dan perilaku remaja.\r\nabcdefgh Penelitian fenomenologi ini mengkaji pengalaman remaja dalam menonton tayangan Tiutube Opra Entertainment episode Mahatir. Menggunakan pendekatan fenomenologi Schutz dan Husserl, studi ini mengungkap makna subjektif, interpretasi, dan dampak konten digital entertainment terhadap persepsi dan perilaku remaja.	duta pariwisata, konsep diri, mojang jajaka	duta pariwisata, konsep diri, mojang jajaka	cmhopfji20005wquj1oavfebv	cmhopfjis0008wqujwu84f09d	\N	\N	\N	26	1	2025-11-08 02:17:59.861	2025-11-08 02:16:27.319	2025-11-10 04:00:03.933	QUALITATIVE
\.


--
-- Data for Name: thesis_files; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.thesis_files (id, "thesisId", "fileType", filename, "originalFilename", "filePath", "fileSize", "mimeType", checksum, "accessLevel", "embargoUntil", "embargoReason", "downloadCount", "sequenceOrder", "createdAt", "updatedAt", "externalUrl", "isExternal", label) FROM stdin;
cmhopfjmt000fwqujtku0s3fk	cmhopfjm0000ewqujze73nr8a	COVER	cover-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-cover.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/cover.pdf	221184	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:13.734	2025-11-07 10:20:13.734	\N	f	Document
cmhopfjn6000gwqujq4c5cagj	cmhopfjm0000ewqujze73nr8a	CHAPTER_1	chapter_1-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-chapter_1.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/chapter_1.pdf	204800	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:13.746	2025-11-07 10:20:13.746	\N	f	Document
cmhopfjne000hwqujmzic9qaq	cmhopfjm0000ewqujze73nr8a	CHAPTER_2	chapter_2-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-chapter_2.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/chapter_2.pdf	282624	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:13.754	2025-11-07 10:20:13.754	\N	f	Document
cmhopfjnm000iwquj3f9809a6	cmhopfjm0000ewqujze73nr8a	CHAPTER_3	chapter_3-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-chapter_3.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/chapter_3.pdf	455680	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:13.762	2025-11-07 10:20:13.762	\N	f	Document
cmhopfjnu000jwqujlvq5yb9h	cmhopfjm0000ewqujze73nr8a	CHAPTER_4	chapter_4-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-chapter_4.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/chapter_4.pdf	237568	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:13.771	2025-11-07 10:20:13.771	\N	f	Document
cmhopfjo3000kwquj3ozbitqq	cmhopfjm0000ewqujze73nr8a	CHAPTER_5	chapter_5-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-chapter_5.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/chapter_5.pdf	461824	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:13.779	2025-11-07 10:20:13.779	\N	f	Document
cmhopfjob000lwqujrxc38ssr	cmhopfjm0000ewqujze73nr8a	BIBLIOGRAPHY	bibliography-cmhopfjm0000ewqujze73nr8a.pdf	Dwi_Cahya_Suiatna-bibliography.pdf	public/uploads/theses/cmhopfjm0000ewqujze73nr8a/bibliography.pdf	220160	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:13.787	2025-11-07 10:20:13.787	\N	f	Document
cmhopfjp0000nwqujyedz1cru	cmhopfjok000mwqujl3t668en	COVER	cover-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-cover.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/cover.pdf	349184	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:13.812	2025-11-07 10:20:13.812	\N	f	Document
cmhopfjpb000owqujjwqz8orv	cmhopfjok000mwqujl3t668en	CHAPTER_1	chapter_1-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-chapter_1.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/chapter_1.pdf	417792	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:13.824	2025-11-07 10:20:13.824	\N	f	Document
cmhopfjpk000pwqujwyavx658	cmhopfjok000mwqujl3t668en	CHAPTER_2	chapter_2-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-chapter_2.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/chapter_2.pdf	328704	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:13.832	2025-11-07 10:20:13.832	\N	f	Document
cmhopfjpr000qwquj00nsjg14	cmhopfjok000mwqujl3t668en	CHAPTER_3	chapter_3-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-chapter_3.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/chapter_3.pdf	437248	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:13.84	2025-11-07 10:20:13.84	\N	f	Document
cmhopfjpz000rwqujo5qdn3nv	cmhopfjok000mwqujl3t668en	CHAPTER_4	chapter_4-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-chapter_4.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/chapter_4.pdf	297984	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:13.847	2025-11-07 10:20:13.847	\N	f	Document
cmhopfjq6000swquj7qmeh08a	cmhopfjok000mwqujl3t668en	CHAPTER_5	chapter_5-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-chapter_5.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/chapter_5.pdf	258048	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:13.855	2025-11-07 10:20:13.855	\N	f	Document
cmhopfjqe000twqujbn9bj46k	cmhopfjok000mwqujl3t668en	BIBLIOGRAPHY	bibliography-cmhopfjok000mwqujl3t668en.pdf	Intan_Sari_Yulianti-bibliography.pdf	public/uploads/theses/cmhopfjok000mwqujl3t668en/bibliography.pdf	288768	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:13.863	2025-11-07 10:20:13.863	\N	f	Document
cmhopfjr3000vwqujn3avbt6q	cmhopfjqo000uwquj1rkez7f5	COVER	cover-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-cover.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/cover.pdf	238592	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:13.888	2025-11-07 10:20:13.888	\N	f	Document
cmhopfjrb000wwqujlvcw1hoq	cmhopfjqo000uwquj1rkez7f5	CHAPTER_1	chapter_1-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-chapter_1.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/chapter_1.pdf	343040	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:13.896	2025-11-07 10:20:13.896	\N	f	Document
cmhopfjrm000xwquj81e1b2ut	cmhopfjqo000uwquj1rkez7f5	CHAPTER_2	chapter_2-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-chapter_2.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/chapter_2.pdf	427008	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:13.907	2025-11-07 10:20:13.907	\N	f	Document
cmhopfjru000ywqujmacop6yb	cmhopfjqo000uwquj1rkez7f5	CHAPTER_3	chapter_3-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-chapter_3.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/chapter_3.pdf	230400	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:13.915	2025-11-07 10:20:13.915	\N	f	Document
cmhopfjs3000zwqujb3x8gh9n	cmhopfjqo000uwquj1rkez7f5	CHAPTER_4	chapter_4-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-chapter_4.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/chapter_4.pdf	468992	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:13.923	2025-11-07 10:20:13.923	\N	f	Document
cmhopfjsa0010wquj4ri25sef	cmhopfjqo000uwquj1rkez7f5	CHAPTER_5	chapter_5-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-chapter_5.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/chapter_5.pdf	295936	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:13.931	2025-11-07 10:20:13.931	\N	f	Document
cmhopfjsi0011wqujbr42w7hb	cmhopfjqo000uwquj1rkez7f5	BIBLIOGRAPHY	bibliography-cmhopfjqo000uwquj1rkez7f5.pdf	Ubu_Ubaeduloh-bibliography.pdf	public/uploads/theses/cmhopfjqo000uwquj1rkez7f5/bibliography.pdf	487424	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:13.938	2025-11-07 10:20:13.938	\N	f	Document
cmhopfjt70013wqujqq79t12p	cmhopfjsr0012wqujtt0mromu	COVER	cover-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-cover.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/cover.pdf	333824	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:13.963	2025-11-07 10:20:13.963	\N	f	Document
cmhopfjte0014wqujt1y7oeuu	cmhopfjsr0012wqujtt0mromu	CHAPTER_1	chapter_1-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-chapter_1.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/chapter_1.pdf	372736	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:13.971	2025-11-07 10:20:13.971	\N	f	Document
cmhopfjtq0015wqujzcbe6nb6	cmhopfjsr0012wqujtt0mromu	CHAPTER_2	chapter_2-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-chapter_2.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/chapter_2.pdf	304128	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:13.982	2025-11-07 10:20:13.982	\N	f	Document
cmhopfjtx0016wqujyk941c6c	cmhopfjsr0012wqujtt0mromu	CHAPTER_3	chapter_3-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-chapter_3.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/chapter_3.pdf	208896	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:13.99	2025-11-07 10:20:13.99	\N	f	Document
cmhopfju60017wqujebyjd9n2	cmhopfjsr0012wqujtt0mromu	CHAPTER_4	chapter_4-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-chapter_4.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/chapter_4.pdf	272384	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:13.998	2025-11-07 10:20:13.998	\N	f	Document
cmhopfjue0018wqujd5q01tgg	cmhopfjsr0012wqujtt0mromu	CHAPTER_5	chapter_5-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-chapter_5.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/chapter_5.pdf	222208	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:14.006	2025-11-07 10:20:14.006	\N	f	Document
cmhopfjum0019wqujdumwlkaj	cmhopfjsr0012wqujtt0mromu	BIBLIOGRAPHY	bibliography-cmhopfjsr0012wqujtt0mromu.pdf	Yadin_Saepul_Rahman-bibliography.pdf	public/uploads/theses/cmhopfjsr0012wqujtt0mromu/bibliography.pdf	507904	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:14.014	2025-11-07 10:20:14.014	\N	f	Document
cmhopfjwj001bwqujeq8bj473	cmhopfjuu001awqujlt5dvkg9	COVER	cover-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-cover.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/cover.pdf	395264	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:14.084	2025-11-07 10:20:14.084	\N	f	Document
cmhopfjz0001cwquj0i5xgrd3	cmhopfjuu001awqujlt5dvkg9	CHAPTER_1	chapter_1-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-chapter_1.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/chapter_1.pdf	477184	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:14.173	2025-11-07 10:20:14.173	\N	f	Document
cmhopfjzb001dwquj3pkogeb5	cmhopfjuu001awqujlt5dvkg9	CHAPTER_2	chapter_2-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-chapter_2.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/chapter_2.pdf	306176	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:14.183	2025-11-07 10:20:14.183	\N	f	Document
cmhopfjzz001ewquj5ev6ip5i	cmhopfjuu001awqujlt5dvkg9	CHAPTER_3	chapter_3-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-chapter_3.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/chapter_3.pdf	423936	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:14.207	2025-11-07 10:20:14.207	\N	f	Document
cmhopfk07001fwqujb3asr5to	cmhopfjuu001awqujlt5dvkg9	CHAPTER_4	chapter_4-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-chapter_4.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/chapter_4.pdf	483328	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:14.216	2025-11-07 10:20:14.216	\N	f	Document
cmhopfk0f001gwquj1nr4c8nh	cmhopfjuu001awqujlt5dvkg9	CHAPTER_5	chapter_5-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-chapter_5.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/chapter_5.pdf	458752	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:14.224	2025-11-07 10:20:14.224	\N	f	Document
cmhopfk0n001hwquj1mx7jign	cmhopfjuu001awqujlt5dvkg9	BIBLIOGRAPHY	bibliography-cmhopfjuu001awqujlt5dvkg9.pdf	Henry_Septian-bibliography.pdf	public/uploads/theses/cmhopfjuu001awqujlt5dvkg9/bibliography.pdf	505856	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:14.231	2025-11-07 10:20:14.231	\N	f	Document
cmhopfk1b001jwquj8b6o7yjm	cmhopfk0v001iwqujialhwlqt	COVER	cover-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-cover.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/cover.pdf	411648	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:14.255	2025-11-07 10:20:14.255	\N	f	Document
cmhopfk1k001kwquj8ljsnbrg	cmhopfk0v001iwqujialhwlqt	CHAPTER_1	chapter_1-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-chapter_1.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/chapter_1.pdf	491520	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:14.264	2025-11-07 10:20:14.264	\N	f	Document
cmhopfk1r001lwqujpub3m9sb	cmhopfk0v001iwqujialhwlqt	CHAPTER_2	chapter_2-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-chapter_2.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/chapter_2.pdf	403456	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:14.271	2025-11-07 10:20:14.271	\N	f	Document
cmhopfk20001mwquj4qb6c3sq	cmhopfk0v001iwqujialhwlqt	CHAPTER_3	chapter_3-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-chapter_3.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/chapter_3.pdf	403456	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:14.281	2025-11-07 10:20:14.281	\N	f	Document
cmhopfk28001nwquj9ely39tg	cmhopfk0v001iwqujialhwlqt	CHAPTER_4	chapter_4-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-chapter_4.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/chapter_4.pdf	357376	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:14.288	2025-11-07 10:20:14.288	\N	f	Document
cmhopfk2g001owquju55a1az0	cmhopfk0v001iwqujialhwlqt	CHAPTER_5	chapter_5-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-chapter_5.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/chapter_5.pdf	490496	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:14.296	2025-11-07 10:20:14.296	\N	f	Document
cmhopfk2n001pwquj09ab4o3z	cmhopfk0v001iwqujialhwlqt	BIBLIOGRAPHY	bibliography-cmhopfk0v001iwqujialhwlqt.pdf	Fauzi_Yudia_Ardiwilaga-bibliography.pdf	public/uploads/theses/cmhopfk0v001iwqujialhwlqt/bibliography.pdf	378880	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:14.304	2025-11-07 10:20:14.304	\N	f	Document
cmhopfk3k001rwqujqs1o2536	cmhopfk2w001qwqujw8lhbkj5	COVER	cover-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-cover.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/cover.pdf	440320	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:14.336	2025-11-07 10:20:14.336	\N	f	Document
cmhopfk3y001swqujez6qhx2q	cmhopfk2w001qwqujw8lhbkj5	CHAPTER_1	chapter_1-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-chapter_1.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/chapter_1.pdf	361472	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:14.351	2025-11-07 10:20:14.351	\N	f	Document
cmhopfk4c001twqujs1sx68i4	cmhopfk2w001qwqujw8lhbkj5	CHAPTER_2	chapter_2-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-chapter_2.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/chapter_2.pdf	503808	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:14.364	2025-11-07 10:20:14.364	\N	f	Document
cmhopfk4k001uwquj9535ur0c	cmhopfk2w001qwqujw8lhbkj5	CHAPTER_3	chapter_3-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-chapter_3.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/chapter_3.pdf	208896	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:14.373	2025-11-07 10:20:14.373	\N	f	Document
cmhopfk4t001vwquj5xmp8d2b	cmhopfk2w001qwqujw8lhbkj5	CHAPTER_4	chapter_4-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-chapter_4.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/chapter_4.pdf	502784	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:14.382	2025-11-07 10:20:14.382	\N	f	Document
cmhopfk5g001wwqujmeofh1qs	cmhopfk2w001qwqujw8lhbkj5	CHAPTER_5	chapter_5-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-chapter_5.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/chapter_5.pdf	303104	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:14.405	2025-11-07 10:20:14.405	\N	f	Document
cmhopfk5r001xwquj1egxc19m	cmhopfk2w001qwqujw8lhbkj5	BIBLIOGRAPHY	bibliography-cmhopfk2w001qwqujw8lhbkj5.pdf	Razhip_Alia_Fahri_Rozan-bibliography.pdf	public/uploads/theses/cmhopfk2w001qwqujw8lhbkj5/bibliography.pdf	304128	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:14.415	2025-11-07 10:20:14.415	\N	f	Document
cmhopfk71001zwqujjab426kn	cmhopfk65001ywqujhzpqz8ob	COVER	cover-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-cover.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/cover.pdf	272384	application/pdf	\N	PUBLIC	\N	\N	0	1	2025-11-07 10:20:14.462	2025-11-07 10:20:14.462	\N	f	Document
cmhopfk7d0020wqujavhnp9s8	cmhopfk65001ywqujhzpqz8ob	CHAPTER_1	chapter_1-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-chapter_1.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/chapter_1.pdf	266240	application/pdf	\N	PUBLIC	\N	\N	0	2	2025-11-07 10:20:14.474	2025-11-07 10:20:14.474	\N	f	Document
cmhopfk7p0021wquj3bvctt30	cmhopfk65001ywqujhzpqz8ob	CHAPTER_2	chapter_2-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-chapter_2.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/chapter_2.pdf	460800	application/pdf	\N	PUBLIC	\N	\N	0	3	2025-11-07 10:20:14.485	2025-11-07 10:20:14.485	\N	f	Document
cmhopfk830022wqujbc06i26l	cmhopfk65001ywqujhzpqz8ob	CHAPTER_3	chapter_3-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-chapter_3.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/chapter_3.pdf	488448	application/pdf	\N	PUBLIC	\N	\N	0	4	2025-11-07 10:20:14.5	2025-11-07 10:20:14.5	\N	f	Document
cmhopfk8g0023wqujd0dp9app	cmhopfk65001ywqujhzpqz8ob	CHAPTER_4	chapter_4-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-chapter_4.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/chapter_4.pdf	210944	application/pdf	\N	PUBLIC	\N	\N	0	5	2025-11-07 10:20:14.512	2025-11-07 10:20:14.512	\N	f	Document
cmhpnlp39000cmvruguqd7vyh	cmhpnl9dj000amvrutd5pix86	OTHER	bab-1.pdf	artikel ara.pdf	public/uploads/theses/temp/bab-1.pdf	143944	application/pdf	a27e98a57a3656c791b553fc4c5b3b97	PUBLIC	\N	\N	1	1	2025-11-08 02:16:47.685	2025-11-08 02:19:03.177	\N	f	Bab 1
cmhopfk8o0024wqujfjt1oq4k	cmhopfk65001ywqujhzpqz8ob	CHAPTER_5	chapter_5-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-chapter_5.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/chapter_5.pdf	281600	application/pdf	\N	PUBLIC	\N	\N	0	6	2025-11-07 10:20:14.521	2025-11-07 10:20:14.521	\N	f	Document
cmhopfk8v0025wqujaejdyh7d	cmhopfk65001ywqujhzpqz8ob	BIBLIOGRAPHY	bibliography-cmhopfk65001ywqujhzpqz8ob.pdf	Fitri_Yunitasari-bibliography.pdf	public/uploads/theses/cmhopfk65001ywqujhzpqz8ob/bibliography.pdf	456704	application/pdf	\N	PUBLIC	\N	\N	0	7	2025-11-07 10:20:14.527	2025-11-07 10:20:14.527	\N	f	Document
cmhpnn62l000emvrue7937z0d	cmhpnl9dj000amvrutd5pix86	OTHER	bab-2.pdf	Praktek P2GP adalah luka sejarah yang harus disembuhkan.docx.pdf	public/uploads/theses/temp/bab-2.pdf	995233	application/pdf	6772fbfdc0f33dc772ccd43085b3f3c7	RESTRICTED	2025-11-11 00:00:00	\N	0	2	2025-11-08 02:17:56.349	2025-11-08 02:17:56.349	\N	f	Bab 2
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, username, password, role, name, email, "isActive", "lastLogin", "createdAt", "updatedAt") FROM stdin;
cmhopfjlv000dwqujw79n73cm	admin	$2b$10$Bl3zMoR75RErYn4VV.619ehsQvySzXhsO4bPFdyi77R79KBC6B2ne	ADMIN	Administrator	admin@uniga.ac.id	t	\N	2025-11-07 10:20:13.699	2025-11-07 10:20:13.699
cmhopfjlq000cwquj2k2suhzb	superadmin	$2b$10$Bl3zMoR75RErYn4VV.619ehsQvySzXhsO4bPFdyi77R79KBC6B2ne	SUPER_ADMIN	Super Administrator	superadmin@uniga.ac.id	t	2025-11-10 06:27:42.326	2025-11-07 10:20:13.695	2025-11-10 06:27:42.335
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: faculties faculties_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.faculties
    ADD CONSTRAINT faculties_pkey PRIMARY KEY (id);


--
-- Name: lecturers lecturers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT lecturers_pkey PRIMARY KEY (id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- Name: statistics_logs statistics_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.statistics_logs
    ADD CONSTRAINT statistics_logs_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (id);


--
-- Name: theses theses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT theses_pkey PRIMARY KEY (id);


--
-- Name: thesis_files thesis_files_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.thesis_files
    ADD CONSTRAINT thesis_files_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: departments_facultyId_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "departments_facultyId_code_key" ON public.departments USING btree ("facultyId", code);


--
-- Name: departments_facultyId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "departments_facultyId_idx" ON public.departments USING btree ("facultyId");


--
-- Name: faculties_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX faculties_code_key ON public.faculties USING btree (code);


--
-- Name: lecturers_departmentId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "lecturers_departmentId_idx" ON public.lecturers USING btree ("departmentId");


--
-- Name: lecturers_email_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX lecturers_email_key ON public.lecturers USING btree (email);


--
-- Name: lecturers_nidn_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX lecturers_nidn_key ON public.lecturers USING btree (nidn);


--
-- Name: services_displayOrder_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "services_displayOrder_idx" ON public.services USING btree ("displayOrder");


--
-- Name: services_isActive_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "services_isActive_idx" ON public.services USING btree ("isActive");


--
-- Name: services_slug_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX services_slug_key ON public.services USING btree (slug);


--
-- Name: statistics_logs_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "statistics_logs_createdAt_idx" ON public.statistics_logs USING btree ("createdAt");


--
-- Name: statistics_logs_eventType_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "statistics_logs_eventType_idx" ON public.statistics_logs USING btree ("eventType");


--
-- Name: statistics_logs_fileId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "statistics_logs_fileId_idx" ON public.statistics_logs USING btree ("fileId");


--
-- Name: statistics_logs_thesisId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "statistics_logs_thesisId_idx" ON public.statistics_logs USING btree ("thesisId");


--
-- Name: system_settings_settingKey_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "system_settings_settingKey_key" ON public.system_settings USING btree ("settingKey");


--
-- Name: theses_advisor1Id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_advisor1Id_idx" ON public.theses USING btree ("advisor1Id");


--
-- Name: theses_advisor2Id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_advisor2Id_idx" ON public.theses USING btree ("advisor2Id");


--
-- Name: theses_departmentId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_departmentId_idx" ON public.theses USING btree ("departmentId");


--
-- Name: theses_examiner1Id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_examiner1Id_idx" ON public.theses USING btree ("examiner1Id");


--
-- Name: theses_examiner2Id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_examiner2Id_idx" ON public.theses USING btree ("examiner2Id");


--
-- Name: theses_examiner3Id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_examiner3Id_idx" ON public.theses USING btree ("examiner3Id");


--
-- Name: theses_graduationYear_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_graduationYear_idx" ON public.theses USING btree ("graduationYear");


--
-- Name: theses_publishedAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_publishedAt_idx" ON public.theses USING btree ("publishedAt");


--
-- Name: theses_researchMethod_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_researchMethod_idx" ON public.theses USING btree ("researchMethod");


--
-- Name: theses_reviewedById_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_reviewedById_idx" ON public.theses USING btree ("reviewedById");


--
-- Name: theses_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX theses_status_idx ON public.theses USING btree (status);


--
-- Name: theses_submitterId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "theses_submitterId_idx" ON public.theses USING btree ("submitterId");


--
-- Name: thesis_files_accessLevel_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "thesis_files_accessLevel_idx" ON public.thesis_files USING btree ("accessLevel");


--
-- Name: thesis_files_fileType_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "thesis_files_fileType_idx" ON public.thesis_files USING btree ("fileType");


--
-- Name: thesis_files_thesisId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "thesis_files_thesisId_idx" ON public.thesis_files USING btree ("thesisId");


--
-- Name: users_role_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX users_role_idx ON public.users USING btree (role);


--
-- Name: users_username_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_username_key ON public.users USING btree (username);


--
-- Name: departments departments_facultyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT "departments_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES public.faculties(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: lecturers lecturers_departmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT "lecturers_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES public.departments(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: statistics_logs statistics_logs_fileId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.statistics_logs
    ADD CONSTRAINT "statistics_logs_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES public.thesis_files(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: statistics_logs statistics_logs_thesisId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.statistics_logs
    ADD CONSTRAINT "statistics_logs_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES public.theses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: theses theses_advisor1Id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_advisor1Id_fkey" FOREIGN KEY ("advisor1Id") REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: theses theses_advisor2Id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_advisor2Id_fkey" FOREIGN KEY ("advisor2Id") REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: theses theses_departmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES public.departments(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: theses theses_examiner1Id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_examiner1Id_fkey" FOREIGN KEY ("examiner1Id") REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: theses theses_examiner2Id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_examiner2Id_fkey" FOREIGN KEY ("examiner2Id") REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: theses theses_examiner3Id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_examiner3Id_fkey" FOREIGN KEY ("examiner3Id") REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: theses theses_reviewedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: theses theses_submitterId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.theses
    ADD CONSTRAINT "theses_submitterId_fkey" FOREIGN KEY ("submitterId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: thesis_files thesis_files_thesisId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.thesis_files
    ADD CONSTRAINT "thesis_files_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES public.theses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: postgres
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict VzIzacYXWDdhpvSdgDHugTMOw9OacIZwRpT4RX5exnZcZxFiBIA8BWooiuJ6v2g

