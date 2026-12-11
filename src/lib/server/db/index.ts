import 'dotenv/config'; // Memuat variabel .env di CLI / tsx
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Gunakan DATABASE_URL jika ada, atau buat fallback dari variabel terpisah
const connectionString = 
  process.env.DATABASE_URL || 
  `postgresql://${process.env.DB_USER || 'widoyo'}:${process.env.DB_PASS || ''}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 's8_sihka_2609'}`;

// Persiapan Client PostgreSQL
const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client, { schema });