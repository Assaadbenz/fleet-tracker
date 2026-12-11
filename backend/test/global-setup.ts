import { execSync } from 'child_process';

/** Resets the test database to the current migrations before the e2e run. */
export default function globalSetup() {
  const url = process.env.DATABASE_URL;
  if (!url || !/test/i.test(url)) {
    throw new Error('e2e tests need DATABASE_URL pointing at a database whose name contains "test".');
  }
  execSync('npx prisma migrate reset --force --skip-seed --skip-generate', { stdio: 'inherit', env: process.env });
}
