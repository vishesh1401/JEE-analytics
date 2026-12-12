import { browserProfile } from '../lib/browser-profile.js';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, beforeEach, test } from 'node:test';

import { applyTargetPreset, evaluate, newDraft, parseTargetDefaults, resolveSimulationTargets, selectedTargetPreset, studyPlan, trend, validateMock } from '../lib/analytics.js';
import { exportMockCsv, parseMockCsv } from '../lib/csv.js';
import { deleteMock, importMocks, listMocks, saveMock } from '../lib/database.js';
import { GET as listRoute, POST as createRoute } from '../app/api/mocks/route.js';
import { PATCH as editRoute, DELETE as deleteRoute } from '../app/api/mocks/[id]/route.js';
import { POST as importRoute, GET as exportRoute } from '../app/api/mocks/csv/route.js';

const directory = mkdtempSync(path.join(os.tmpdir(), 'jee-next-test-'));
let count = 0;
let database;
beforeEach(() => {
  database = path.join(directory, `mock-${++count}.db`);
  process.env.JEE_DB_PATH = database;
});
after(() => rmSync(directory, { recursive: true, force: true }));

function mock(name = 'Practice 1', date = '2026-12-01') {
  const draft = newDraft(date);
  draft.name = name;
  draft.subjects.physics.correct = '12';
  draft.subjects.physics.incorrect = '6';
  return validateMock(draft).record;
}

test('marks and target gaps use the JEE marking scheme', () => {
  const result = evaluate(mock());
  assert.equal(result.score, 42);
  assert.equal(result.gross, 48);
  assert.equal(result.attempted, 18);
  assert.equal(result.skipped, 57);
  assert.equal(result.accuracy, 66.67);
  assert.equal(result.skipRecovery, 6);
  assert.equal(result.correctionGain, 30);
  assert.equal(result.delta, -158);
  assert.equal(studyPlan(result).subjects[0].status, 'Review errors');
  assert.equal(evaluate(mock(), { physics: 42 }).rows[0].gap, 0);
});

test('validation rejects fractional counts, overflow, impossible dates and invalid targets', () => {
  const draft = newDraft('2026-02-29');
  draft.subjects.physics = { correct: '21', incorrect: '5', target: '80' };
  draft.subjects.chemistry.correct = '13.5';
  draft.subjects.math.target = '101';
  assert.deepEqual(Object.keys(validateMock(draft).errors), ['date', 'physics', 'chemistry', 'math']);
});

test('CSV preserves multiline notes, rejects malformed records and skips exact duplicates', () => {
  const first = { ...mock('NA, "Mock"'), notes: 'Line one\nLine two' };
  const serialized = exportMockCsv([first]);
  assert.deepEqual(parseMockCsv(serialized), [first]);
  assert.throws(() => parseMockCsv(`${serialized}broken,row\n`), /No mocks were imported/);
  assert.throws(() => parseMockCsv(serialized.replace('physics_correct', 'mock_name')), /duplicate column/);
  const header = serialized.slice(0, serialized.indexOf('\n'));
  assert.throws(() => parseMockCsv(`${header},is_sample\nFake,2026-11-01,1,0,0,0,0,0,75,75,50,,1`), /No mocks were imported/);
  assert.deepEqual(importMocks([first, first]), { added: 1, skipped: 1 });
  assert.deepEqual(importMocks([first]), { added: 0, skipped: 1 });
});

test('SQLite edits keep the ID and creation time, and the legacy migration only removes flagged rows', () => {
  const first = saveMock(mock());
  const sample = saveMock(mock('Legacy synthetic'));
  const sqlite = new DatabaseSync(database);
  try {
    sqlite.exec(`UPDATE mocks SET is_sample = 1 WHERE id = ${sample.id}; PRAGMA user_version = 1;`);
    const original = sqlite.prepare('SELECT * FROM mocks WHERE id = ?').get(first.id);
    assert.deepEqual(listMocks(), [first]);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM mocks').get().count, 1);
    assert.equal(sqlite.prepare('PRAGMA user_version').get().user_version, 2);
    assert.deepEqual(sqlite.prepare('SELECT * FROM mocks WHERE id = ?').get(first.id), original);
    const edited = saveMock(mock('Revised mock'), first.id);
    assert.equal(edited.id, first.id);
    assert.equal(sqlite.prepare('SELECT created_at FROM mocks WHERE id = ?').get(first.id).created_at, original.created_at);
    deleteMock(first.id);
    assert.deepEqual(listMocks(), []);
  } finally {
    sqlite.close();
  }
});

test('SQLite rolls back the whole import if a later insert fails', () => {
  assert.deepEqual(listMocks(), []);
  const sqlite = new DatabaseSync(database);
  try {
    sqlite.exec(`CREATE TRIGGER reject_second BEFORE INSERT ON mocks
      WHEN NEW.mock_name = 'Reject this row' BEGIN SELECT RAISE(ABORT, 'blocked'); END;`);
    assert.throws(() => importMocks([mock(), mock('Reject this row')]), /blocked/);
    assert.deepEqual(listMocks(), []);
  } finally {
    sqlite.close();
  }
});

test('trends use date and ID order and wait for three rows before calculating an average', () => {
  const points = trend([
    { ...mock('3', '2026-12-02'), id: 8 },
    { ...mock('2'), id: 6 },
    { ...mock('1'), id: 5 },
  ], 'score');
  assert.deepEqual(points.map(({ name }) => name), ['1', '2', '3']);
  assert.deepEqual(points.map(({ average }) => average), [null, null, 42]);
});

test('route handlers support CRUD and CSV, and reject invalid cross-origin writes', async () => {
  const origin = 'http://127.0.0.1:3000';
  const req = (route, method, body, headers = {}) => new Request(origin + route, { method, body, headers });
  const created = await createRoute(req('/api/mocks', 'POST', JSON.stringify(mock())));
  assert.equal(created.status, 201);
  const saved = await created.json();
  const params = { params: Promise.resolve({ id: String(saved.id) }) };
  const revised = await editRoute(req('/api/mocks/1', 'PATCH', JSON.stringify(mock('Changed'))), params);
  assert.equal((await revised.json()).name, 'Changed');
  const duplicate = await importRoute(req('/api/mocks/csv', 'POST', await exportRoute().text()));
  assert.deepEqual(await duplicate.json(), { added: 0, skipped: 1 });
  const forbidden = await deleteRoute(req('/api/mocks/1', 'DELETE', null, { Origin: 'http://other.example' }), params);
  assert.equal(forbidden.status, 403);
  const normalizedUrl = new Request('http://localhost:3000/api/mocks/1', {
    method: 'PATCH',
    headers: { Origin: origin, Host: '127.0.0.1:3000' },
    body: JSON.stringify(mock('Loopback edit')),
  });
  assert.equal((await editRoute(normalizedUrl, params)).status, 200);
  assert.equal((await deleteRoute(req('/api/mocks/1', 'DELETE'), params)).status, 204);
});

test('the hosted build cannot create or read a server-side SQLite history', async () => {
  const previous = process.env.JEE_BROWSER_STORAGE;
  process.env.JEE_BROWSER_STORAGE = '1';
  try {
    assert.equal(listRoute().status, 409);
    assert.equal(exportRoute().status, 409);
    const request = new Request('http://127.0.0.1:3000/api/mocks', {
      method: 'POST', body: JSON.stringify(mock()),
    });
    assert.equal((await createRoute(request)).status, 409);
    assert.equal(existsSync(database), false);
  } finally {
    if (previous === undefined) delete process.env.JEE_BROWSER_STORAGE;
    else process.env.JEE_BROWSER_STORAGE = previous;
  }
});

test('Custom can be selected before changing any of the preset targets', () => {
  const draft = newDraft('2026-12-01');
  draft.subjects.physics.correct = '10';
  assert.equal(selectedTargetPreset(draft), '1');
  const custom = applyTargetPreset(draft, 'custom');
  assert.equal(selectedTargetPreset(custom), 'custom');
  assert.deepEqual(custom.subjects, draft.subjects);
  custom.subjects.physics.target = '66';
  const { record } = validateMock(custom);
  assert.equal(evaluate(record).target, 191);
  assert.equal(evaluate(record).score, 40);
  assert.equal(applyTargetPreset(custom, '0').subjects.physics.target, '60');
});

test('what-if targets use valid values and keep saved targets during blank or invalid input', () => {
  const result = resolveSimulationTargets({ physics: '', chemistry: '0', math: '101' });
  assert.deepEqual(result, { targets: { chemistry: 0 }, invalid: { math: true } });
  assert.equal(evaluate(mock(), result.targets).target, 125);
  const edited = resolveSimulationTargets({ physics: '62' });
  assert.equal(evaluate(mock(), edited.targets).target, 187);
});

test('new mocks prefill saved defaults, including a zero target, with fresh answer counts', () => {
  const defaults = parseTargetDefaults({ physics: 76, chemistry: 83, math: 0 });
  const draft = newDraft('2026-12-12', defaults);
  assert.equal(selectedTargetPreset(draft), 'custom');
  assert.deepEqual(Object.values(draft.subjects).map((subject) => subject.target), ['76', '83', '0']);
  assert.deepEqual(Object.values(draft.subjects).map((subject) => subject.correct), ['0', '0', '0']);
  assert.equal(parseTargetDefaults({ physics: 76, chemistry: 83, math: 101 }), null);
});

test('browser profiles keep the old guest keys and separate accounts', () => {
  const guest = {
    historyKey: 'personal',
    draftKey: 'jee-next-draft-v1',
    targetDefaultsKey: 'jee-target-defaults-v1',
  };
  assert.deepEqual(browserProfile(), guest);
  const profiles = [guest, browserProfile('first-account'), browserProfile('second-account')];
  for (const field of Object.keys(guest)) {
    assert.equal(new Set(profiles.map((profile) => profile[field])).size, 3);
  }
});
