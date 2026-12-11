import { parse } from 'csv-parse/browser/esm/sync';
import { SUBJECTS, PRESETS, validateMock } from './analytics.js';

export const REQUIRED_COLUMNS = [
  'mock_name', 'mock_date',
  ...SUBJECTS.flatMap(({ key }) => [`${key}_correct`, `${key}_incorrect`]),
];
export const CSV_COLUMNS = [...REQUIRED_COLUMNS, ...SUBJECTS.map(({ key }) => `${key}_target`), 'notes'];

export class InputError extends Error {
  constructor(message, status = 400, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function parseMockCsv(text) {
  let rows;
  try {
    rows = parse(text, { bom: true, relax_column_count: true, skip_empty_lines: true, info: true });
  } catch (error) {
    throw new InputError(`Invalid CSV near line ${error.lines ?? 1}. Check the separators and quoted fields.`);
  }
  const [header, ...records] = rows;
  if (!header) throw new InputError('The CSV needs a header row.');
  if (new Set(header.record).size !== header.record.length) throw new InputError('The CSV has duplicate column names.');
  const missing = REQUIRED_COLUMNS.filter((column) => !header.record.includes(column));
  if (missing.length) throw new InputError(`Missing CSV columns: ${missing.join(', ')}.`);

  const issues = [];
  let invalid = 0;
  const validated = [];
  for (const { record, info } of records) {
    const prefix = `CSV record ${info.records} (ending on line ${info.lines})`;
    let errors = [];
    if (record.length !== header.record.length) {
      errors = [`Expected ${header.record.length} columns, found ${record.length}.`];
    } else {
      const raw = Object.fromEntries(header.record.map((column, index) => [column, record[index]]));
      if (!['', '0', '0.0'].includes((raw.is_sample ?? '').trim())) {
        errors = ['Personal imports require is_sample to be blank or 0.'];
      } else {
        const { errors: fields, record: mock } = validateMock({
          name: raw.mock_name, date: raw.mock_date, notes: raw.notes,
          subjects: Object.fromEntries(SUBJECTS.map(({ key }, index) => [
            key, {
              correct: raw[`${key}_correct`],
              incorrect: raw[`${key}_incorrect`],
              target: raw[`${key}_target`]?.trim() || PRESETS[1].targets[index],
            },
          ])),
        });
        if (Object.keys(fields).length) errors = Object.values(fields);
        else validated.push(mock);
      }
    }
    if (errors.length) {
      invalid++;
      if (issues.length < 10) issues.push(`${prefix}. ${errors.join(' ')}`);
    }
  }
  if (invalid) {
    if (invalid > issues.length) issues.push(`And ${invalid - issues.length} more invalid record(s).`);
    throw new InputError('Fix the CSV and try again. No mocks were imported.', 400, issues);
  }
  return validated;
}

export function recordToColumns(mock) {
  return [
    mock.name, mock.date,
    ...SUBJECTS.flatMap(({ key }) => [mock.subjects[key].correct, mock.subjects[key].incorrect]),
    ...SUBJECTS.map(({ key }) => mock.subjects[key].target),
    mock.notes,
  ];
}

export function exportMockCsv(mocks) {
  const escape = (value) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [CSV_COLUMNS, ...mocks.map(recordToColumns)]
    .map((row) => row.map(escape).join(',')).join('\n') + '\n';
}
