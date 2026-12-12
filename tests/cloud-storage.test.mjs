import assert from 'node:assert/strict';
import test from 'node:test';
import { neonConfig } from '@neondatabase/serverless';
import {
  deleteAccountMock,
  importAccountMocks,
  readAccountWorkspace,
  saveAccountMock,
  setAccountTargets,
} from '../lib/cloud-storage.js';

const pgResult = (fields = [], rows = []) => ({
  fields: fields.map(([name, dataTypeID]) => ({ name, dataTypeID })),
  rows,
});

test('cloud history binds the authenticated owner on reads, writes and CSV imports', async (t) => {
  const originalUrl = process.env.DATABASE_URL;
  const originalFetch = neonConfig.fetchFunction;
  process.env.DATABASE_URL = 'postgresql://fixture:fixture@example.invalid/db';
  t.after(() => {
    neonConfig.fetchFunction = originalFetch;
    if (originalUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalUrl;
  });

  const owner = 'first-account';
  const otherOwner = 'second-account';
  const mock = { name: 'Practice 1', date: '2026-01-01', notes: '', subjects: {} };
  const targets = { physics: 50, chemistry: 60, math: 70 };
  const recordResult = pgResult([['id', 23], ['mock_record', 3802]], [['42', JSON.stringify(mock)]]);
  const targetsResult = pgResult([['default_targets', 3802]], [[JSON.stringify(targets)]]);
  const calls = [];
  neonConfig.fetchFunction = async (_url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body);
    const process = ({ query, params }) => {
      if (params[0] === otherOwner) return pgResult([['id', 23]]);
      if (query.includes('default_targets') && (query.startsWith('SELECT') || query.startsWith('INSERT'))) return targetsResult;
      if (query.startsWith('SELECT id, mock_record') || query.includes('RETURNING id, mock_record')) return recordResult;
      if (query.startsWith('WITH incoming') || query.startsWith('DELETE')) return pgResult([['id', 23]], [['42']]);
      return pgResult();
    };
    return Response.json(body.queries ? { results: body.queries.map(process) } : process(body));
  };

  assert.deepEqual(await readAccountWorkspace(owner), { mocks: [{ ...mock, id: 42 }], defaultTargets: targets });
  assert.deepEqual(await saveAccountMock(owner, mock), { ...mock, id: 42 });
  assert.deepEqual(await saveAccountMock(owner, mock, 42), { ...mock, id: 42 });
  assert.deepEqual(await importAccountMocks(owner, [mock, mock]), { added: 1, skipped: 1 });
  assert.deepEqual(await setAccountTargets(owner, targets), targets);
  await assert.rejects(deleteAccountMock(otherOwner, 42), { status: 404 });

  const queries = calls.flatMap((call) => call.queries ?? [call]);
  for (const { query } of queries) {
    assert(!query.includes(owner));
    assert(!query.includes(otherOwner));
  }
  const read = queries.find(({ query }) => query.startsWith('SELECT id, mock_record'));
  const update = queries.find(({ query }) => query.startsWith('UPDATE'));
  const remove = queries.find(({ query }) => query.startsWith('DELETE'));
  const importCall = calls.find(({ queries }) => queries?.some(({ query }) => query.startsWith('WITH incoming')));
  assert.match(read.query, /WHERE owner_key = \$1/);
  assert.deepEqual(read.params, [owner]);
  assert.match(update.query, /WHERE owner_key = \$2 AND id = \$3/);
  assert.deepEqual(update.params, [JSON.stringify(mock), owner, '42']);
  assert.match(remove.query, /WHERE owner_key = \$1 AND id = \$2/);
  assert.deepEqual(remove.params, [otherOwner, '42']);
  assert.match(importCall.queries[0].query, /pg_advisory_xact_lock/);
  assert.match(importCall.queries[1].query, /saved\.owner_key = \$3 AND saved\.mock_record = incoming\.mock_record/);
  assert.deepEqual(importCall.queries[1].params, [JSON.stringify([mock, mock]), owner, owner]);
});
