import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_DIR = path.resolve(__dirname, '../../../backend');

function runBackendDbScript<T = any>(script: string, args: Record<string, any> = {}): T {
  const runner = `
    require('dotenv').config({ path: '.env' });
    const { Client } = require('pg');
    const args = JSON.parse(process.env.PW_DB_ARGS || '{}');
    (async () => {
      const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
      await client.connect();
      try {
        ${script}
      } finally {
        await client.end();
      }
    })().catch((err) => {
      console.error(err);
      process.exit(1);
    });
  `;

  const out = execFileSync(process.execPath, ['-e', runner], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      PW_DB_ARGS: JSON.stringify(args),
    },
    encoding: 'utf-8',
  });

  const lines = out.trim().split(/\r?\n/).filter(Boolean);
  const lastLine = lines[lines.length - 1] || 'null';
  return JSON.parse(lastLine) as T;
}

export function getWalletBalance(email: string): number {
  return runBackendDbScript<number>(
    `
      const res = await client.query(
        'SELECT w.balance FROM wallets w JOIN users u ON u.user_id = w.user_id WHERE LOWER(u.email) = LOWER($1) LIMIT 1',
        [args.email]
      );
      console.log(JSON.stringify(Number(res.rows[0]?.balance ?? 0)));
    `,
    { email }
  );
}

export function getClassRequestByCode(classCode: string): any {
  return runBackendDbScript<any>(
    `
      const res = await client.query(
        'SELECT * FROM class_requests WHERE class_code = $1 LIMIT 1',
        [args.classCode]
      );
      console.log(JSON.stringify(res.rows[0] ?? null));
    `,
    { classCode }
  );
}

export function setPaymentDeadlinePast(classCode: string): void {
  runBackendDbScript(
    `
      await client.query(
        "UPDATE class_requests SET payment_deadline = NOW() - INTERVAL '2 hours' WHERE class_code = $1",
        [args.classCode]
      );
      console.log('true');
    `,
    { classCode }
  );
}

export function setRefundDeadlinePast(classId: string): void {
  runBackendDbScript(
    `
      await client.query(
        "UPDATE offline_classes SET refund_deadline = NOW() - INTERVAL '2 hours' WHERE class_id = $1",
        [args.classId]
      );
      console.log('true');
    `,
    { classId }
  );
}

export function getOfflineClassByCode(classCode: string): any {
  return runBackendDbScript<any>(
    `
      const res = await client.query(
        'SELECT * FROM offline_classes WHERE class_offline_code = $1 LIMIT 1',
        [args.classCode]
      );
      console.log(JSON.stringify(res.rows[0] ?? null));
    `,
    { classCode }
  );
}

export function cleanupTestClassRequests(namePrefix: string): void {
  runBackendDbScript(
    `
      const reqs = await client.query(
        'SELECT request_id, class_code FROM class_requests WHERE student_name LIKE $1',
        [args.prefix + '%']
      );
      const ids = reqs.rows.map((r) => r.request_id);
      const codes = reqs.rows.map((r) => r.class_code).filter(Boolean);

      const classes = await client.query(
        'SELECT class_id FROM offline_classes WHERE student_name LIKE $1 OR (array_length($2::text[], 1) > 0 AND class_offline_code = ANY($2::text[]))',
        [args.prefix + '%', codes]
      );
      const classIds = classes.rows.map((c) => c.class_id);
      if (classIds.length > 0) {
        await client.query('DELETE FROM refund_tickets WHERE class_id = ANY($1::uuid[])', [classIds]);
        await client.query('DELETE FROM offline_class_payments WHERE class_id = ANY($1::uuid[])', [classIds]);
        await client.query('DELETE FROM offline_classes WHERE class_id = ANY($1::uuid[])', [classIds]);
      }

      if (ids.length > 0) {
        await client.query('DELETE FROM offline_class_payments WHERE class_request_id = ANY($1::uuid[])', [ids]);
        await client.query('DELETE FROM class_applications WHERE class_request_id = ANY($1::uuid[])', [ids]);
        await client.query('DELETE FROM class_requests WHERE request_id = ANY($1::uuid[])', [ids]);
      }
      console.log('true');
    `,
    { prefix: namePrefix }
  );
}
