import { optionalImport } from '../utils/moduleLoader.js';

const prismaModule = await optionalImport('@prisma/client', () => import('../utils/stubs/prismaClient.js'));
const PrismaClient = prismaModule?.PrismaClient ?? prismaModule?.default?.PrismaClient ?? prismaModule?.default ?? prismaModule;

const prisma = new PrismaClient();

export default prisma;
