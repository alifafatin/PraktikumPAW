const fs = require('node:fs');
const path = require('node:path');
const localEnv = path.resolve(process.cwd(), '.env');
const backendEnv = path.resolve(process.cwd(), 'backend', '.env');
const envPath = fs.existsSync(backendEnv) ? backendEnv : localEnv;

require('dotenv').config({ path: envPath });

const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL belum dikonfigurasi untuk backend.');
}

const adapter = new PrismaPg({ connectionString });
const log = process.env.NODE_ENV === 'development'
  ? ['query', 'warn', 'error']
  : ['warn', 'error'];
const prisma = new PrismaClient({ adapter, log });

module.exports = prisma;
