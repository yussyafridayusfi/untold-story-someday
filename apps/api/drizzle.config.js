import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

// drizzle-kit runs with apps/api as the working directory; the shared .env lives at the repo root.
config({ path: '../../.env', quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env at the repo root.');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.js',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL },
  strict: true,
  verbose: true,
});
