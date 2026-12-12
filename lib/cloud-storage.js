import { neon } from '@neondatabase/serverless';
import { InputError } from './csv.js';

let client;
let schemaReady;

async function database() {
  if (!process.env.DATABASE_URL) throw new InputError('Account sync is not configured yet.', 503);
  client ??= neon(process.env.DATABASE_URL);
  const sql = client;
  schemaReady ??= sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended('jee-analytics:account-schema', 0))`,
    sql`CREATE TABLE IF NOT EXISTS public.jee_account_mocks (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      owner_key text NOT NULL,
      mock_record jsonb NOT NULL
    )`,
    sql`CREATE INDEX IF NOT EXISTS jee_account_mocks_owner_idx
      ON public.jee_account_mocks (owner_key, (mock_record ->> 'date') DESC, id DESC)`,
    sql`CREATE TABLE IF NOT EXISTS public.jee_account_preferences (
      owner_key text PRIMARY KEY,
      default_targets jsonb NOT NULL
    )`,
  ], { isolationLevel: 'ReadCommitted' }).catch((error) => {
    schemaReady = undefined;
    throw error;
  });
  await schemaReady;
  return sql;
}

function toMock({ id, mock_record }) {
  return { ...mock_record, id };
}

// Serialize writes per account so a retried CSV import sees any earlier save.
async function writeMocks(owner, query) {
  const sql = await database();
  const [, result] = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${'jee-analytics:account:' + owner}, 0))`,
    query(sql),
  ], { isolationLevel: 'ReadCommitted' });
  return result;
}

export async function listAccountMocks(owner) {
  const sql = await database();
  const rows = await sql`SELECT id, mock_record FROM public.jee_account_mocks
    WHERE owner_key = ${owner} ORDER BY mock_record ->> 'date' DESC, id DESC`;
  return rows.map(toMock);
}

export async function readAccountWorkspace(owner) {
  const sql = await database();
  const [mocks, settings] = await sql.transaction([
    sql`SELECT id, mock_record FROM public.jee_account_mocks
      WHERE owner_key = ${owner} ORDER BY mock_record ->> 'date' DESC, id DESC`,
    sql`SELECT default_targets FROM public.jee_account_preferences WHERE owner_key = ${owner}`,
  ], { isolationLevel: 'RepeatableRead', readOnly: true });
  return { mocks: mocks.map(toMock), defaultTargets: settings[0]?.default_targets ?? null };
}

export async function saveAccountMock(owner, record, id) {
  const payload = JSON.stringify(record);
  const [row] = await writeMocks(owner, (sql) => id === undefined
    ? sql`INSERT INTO public.jee_account_mocks (owner_key, mock_record)
      VALUES (${owner}, ${payload}::jsonb) RETURNING id, mock_record`
    : sql`UPDATE public.jee_account_mocks SET mock_record = ${payload}::jsonb
      WHERE owner_key = ${owner} AND id = ${id} RETURNING id, mock_record`);
  if (!row) throw new InputError('This mock is no longer in History.', 404);
  return toMock(row);
}

export async function deleteAccountMock(owner, id) {
  const [row] = await writeMocks(owner, (sql) => sql`DELETE FROM public.jee_account_mocks
    WHERE owner_key = ${owner} AND id = ${id} RETURNING id`);
  if (!row) throw new InputError('This mock is no longer in History.', 404);
}

export async function importAccountMocks(owner, records) {
  if (!records.length) return { added: 0, skipped: 0 };
  const rows = await writeMocks(owner, (sql) => sql`WITH incoming AS (
      SELECT mock_record, min(position) AS position
      FROM jsonb_array_elements(${JSON.stringify(records)}::jsonb) WITH ORDINALITY AS candidate(mock_record, position)
      GROUP BY mock_record
    )
    INSERT INTO public.jee_account_mocks (owner_key, mock_record)
    SELECT ${owner}, incoming.mock_record FROM incoming
    WHERE NOT EXISTS (
      SELECT 1 FROM public.jee_account_mocks AS saved
      WHERE saved.owner_key = ${owner} AND saved.mock_record = incoming.mock_record
    )
    ORDER BY incoming.position
    RETURNING id`);
  return { added: rows.length, skipped: records.length - rows.length };
}

export async function setAccountTargets(owner, targets) {
  const sql = await database();
  const [row] = await sql`INSERT INTO public.jee_account_preferences (owner_key, default_targets)
    VALUES (${owner}, ${JSON.stringify(targets)}::jsonb)
    ON CONFLICT (owner_key) DO UPDATE SET default_targets = EXCLUDED.default_targets
    RETURNING default_targets`;
  return row.default_targets;
}
