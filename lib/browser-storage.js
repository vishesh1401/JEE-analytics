import { exportMockCsv, parseMockCsv, recordToColumns } from './csv.js';

const STORE = 'history';
const KEY = 'personal';

function openHistory() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('jee-analytics', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// A single read-write transaction serializes changes across tabs and only reports
// success once the browser commits the updated history.
async function withHistory(update) {
  const db = await openHistory();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, update ? 'readwrite' : 'readonly');
      const store = transaction.objectStore(STORE);
      const request = store.get(KEY);
      let result;
      let operationError;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(operationError ?? transaction.error);
      request.onsuccess = () => {
        const history = request.result ?? { mocks: [], nextId: 1 };
        if (!update) {
          result = history.mocks;
          return;
        }
        try {
          result = update(history);
          store.put(history, KEY);
        } catch (error) {
          operationError = error;
          transaction.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}

export function listBrowserMocks() {
  return withHistory();
}

export function saveBrowserMock(record, id) {
  return withHistory((history) => {
    if (id === undefined) {
      const saved = { ...record, id: history.nextId++ };
      history.mocks.push(saved);
      return saved;
    }
    const index = history.mocks.findIndex((mock) => mock.id === id);
    if (index === -1) throw new Error('This mock is no longer in History.');
    const saved = { ...record, id };
    history.mocks[index] = saved;
    return saved;
  });
}

export function deleteBrowserMock(id) {
  return withHistory((history) => {
    const index = history.mocks.findIndex((mock) => mock.id === id);
    if (index === -1) throw new Error('This mock is no longer in History.');
    history.mocks.splice(index, 1);
  });
}

async function readCsv(file) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error('Choose a readable UTF-8 CSV and try again.');
  }
  return parseMockCsv(text);
}

export async function importBrowserMocks(file) {
  const records = await readCsv(file);
  return withHistory((history) => {
    const existing = new Set(history.mocks.map((mock) => JSON.stringify(recordToColumns(mock))));
    let added = 0;
    for (const record of records) {
      const signature = JSON.stringify(recordToColumns(record));
      if (existing.has(signature)) continue;
      existing.add(signature);
      history.mocks.push({ ...record, id: history.nextId++ });
      added++;
    }
    return { added, skipped: records.length - added, mocks: history.mocks };
  });
}

export async function downloadBrowserMocks() {
  const mocks = await listBrowserMocks();
  mocks.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const blob = new Blob([exportMockCsv(mocks)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'jee_mocks_export.csv';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
