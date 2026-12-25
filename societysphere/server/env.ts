import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

/** Reads .env. On the first run it creates one, with a random Secretary password and invitation code. */
export function loadEnv(file = '.env') {
  if (!existsSync(file)) {
    const random = () => randomBytes(5).toString('hex');
    writeFileSync(file, [
      '# Paste your Neon connection string here. Leave empty to use a local database in .data/',
      'DATABASE_URL=',
      '',
      '# The first Secretary account. Used only while no Secretary exists.',
      'ADMIN_NAME=Secretary',
      'ADMIN_EMAIL=secretary@society.local',
      `ADMIN_PASSWORD=Sec-${random()}-1`,
      '',
      '# New members must type this code to register.',
      `INVITE_CODE=${random().toUpperCase()}`,
      '',
    ].join('\n'));
    console.log(`Created ${file}. Open it to see the Secretary login.`);
  }
  process.loadEnvFile(file);
}
