import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SUBJECTS } from './analytics.js';
import { usesBrowserStorage } from './storage-mode.js';
import { CSV_COLUMNS, InputError, recordToColumns } from './csv.js';

const columns = CSV_COLUMNS.join(', ');
const markers = CSV_COLUMNS.map(() => '?').join(', ');
const assignments = CSV_COLUMNS.map((column) => `${column} = ?`).join(', ');
const match = CSV_COLUMNS.map((column) => `${column} = ?`).join(' AND ');
const records = `SELECT id, ${columns} FROM mocks WHERE is_sample = 0`;

function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrate(db) {
  if (db.prepare('PRAGMA user_version').get().user_version === 2) return;
  transaction(db, () => {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version === 2) return;
    if (version !== 0 && version !== 1) throw new Error('Unsupported database version.');
    db.exec(`
      CREATE TABLE IF NOT EXISTS mocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mock_name TEXT NOT NULL, mock_date TEXT NOT NULL,
        physics_correct INTEGER NOT NULL, physics_incorrect INTEGER NOT NULL,
        chemistry_correct INTEGER NOT NULL, chemistry_incorrect INTEGER NOT NULL,
        math_correct INTEGER NOT NULL, math_incorrect INTEGER NOT NULL,
        physics_target INTEGER NOT NULL DEFAULT 75, chemistry_target INTEGER NOT NULL DEFAULT 75,
        math_target INTEGER NOT NULL DEFAULT 50, notes TEXT NOT NULL DEFAULT '',
        is_sample INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS mocks_origin_date_idx ON mocks (is_sample, mock_date DESC, id DESC);
      DELETE FROM mocks WHERE is_sample = 1;
      PRAGMA user_version = 2;
    `);
  });
}

function withDb(work) {
  if (usesBrowserStorage()) {
    throw new InputError('This deployment keeps mock history in your browser.', 409);
  }
  const filename = path.resolve(/* turbopackIgnore: true */ process.env.JEE_DB_PATH || 'data/jee_analytics.db');
  mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 3000');
    migrate(db);
    return work(db);
  } finally {
    db.close();
  }
}

function fromRow(row) {
  return {
    id: row.id, name: row.mock_name, date: row.mock_date, notes: row.notes,
    subjects: Object.fromEntries(SUBJECTS.map(({ key }) => [
      key, { correct: row[`${key}_correct`], incorrect: row[`${key}_incorrect`], target: row[`${key}_target`] },
    ])),
  };
}

export function listMocks() {
  return withDb((db) => db.prepare(`${records} ORDER BY mock_date DESC, id DESC`).all().map(fromRow));
}

export function saveMock(mock, id) {
  return withDb((db) => transaction(db, () => {
    const params = recordToColumns(mock);
    if (id === undefined) {
      id = Number(db.prepare(`INSERT INTO mocks (${columns}) VALUES (${markers})`).run(...params).lastInsertRowid);
    } else if (!db.prepare(`UPDATE mocks SET ${assignments} WHERE id = ? AND is_sample = 0`).run(...params, id).changes) {
      throw new InputError('This mock is no longer in History.', 404);
    }
    return fromRow(db.prepare(`${records} AND id = ?`).get(id));
  }));
}

export function deleteMock(id) {
  return withDb((db) => {
    if (!db.prepare('DELETE FROM mocks WHERE id = ? AND is_sample = 0').run(id).changes) {
      throw new InputError('This mock is no longer in History.', 404);
    }
  });
}

export function importMocks(mocks) {
  return withDb((db) => transaction(db, () => {
    const existing = db.prepare(`SELECT 1 FROM mocks WHERE is_sample = 0 AND ${match}`);
    const insert = db.prepare(`INSERT INTO mocks (${columns}) VALUES (${markers})`);
    let added = 0;
    for (const mock of mocks) {
      const params = recordToColumns(mock);
      if (existing.get(...params)) continue;
      insert.run(...params);
      added++;
    }
    return { added, skipped: mocks.length - added };
  }));
}
