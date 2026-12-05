import { Pool } from 'pg';

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://ledger:ledger_secret@localhost:5434/ledger_test?schema=public';

export async function resetTestDatabase(): Promise<void> {
  const pool = new Pool({ connectionString: TEST_DB_URL });
  try {
    await pool.query(
      'TRUNCATE TABLE budgets, transactions, categories, users RESTART IDENTITY CASCADE',
    );
  } finally {
    await pool.end();
  }
}
