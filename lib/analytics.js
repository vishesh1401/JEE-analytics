export const SUBJECTS = [
  { key: 'physics', label: 'Physics', short: 'Phy' },
  { key: 'chemistry', label: 'Chemistry', short: 'Chem' },
  { key: 'math', label: 'Mathematics', short: 'Math' },
];

export const PRESETS = [
  { label: 'Balanced · 180', targets: [60, 60, 60] },
  { label: 'Focused · 200', targets: [75, 75, 50] },
  { label: 'Stretch · 240', targets: [85, 85, 70] },
];

export function newDraft(date = '', defaultTargets = null) {
  return {
    name: '', date, notes: '', targetPreset: defaultTargets ? 'custom' : '1',
    subjects: Object.fromEntries(SUBJECTS.map(({ key }, index) => [
      key, { correct: '0', incorrect: '0', target: String(defaultTargets?.[key] ?? PRESETS[1].targets[index]) },
    ])),
  };
}

export function mockDraft(mock) {
  const subjects = Object.fromEntries(SUBJECTS.map(({ key }) => [
    key, Object.fromEntries(Object.entries(mock.subjects[key]).map(([field, value]) => [field, String(value)])),
  ]));
  return { name: mock.name, date: mock.date, notes: mock.notes, subjects };
}

export function selectedTargetPreset(draft) {
  if (draft.targetPreset !== undefined) return draft.targetPreset;
  const index = PRESETS.findIndex(({ targets }) => SUBJECTS.every(({ key }, subject) =>
    String(targets[subject]) === draft.subjects[key].target));
  return index === -1 ? 'custom' : String(index);
}

export function applyTargetPreset(draft, targetPreset) {
  if (targetPreset === 'custom') return { ...draft, targetPreset };
  return {
    ...draft, targetPreset,
    subjects: Object.fromEntries(SUBJECTS.map(({ key }, index) => [
      key, { ...draft.subjects[key], target: String(PRESETS[Number(targetPreset)].targets[index]) },
    ])),
  };
}

function wholeNumber(value, max) {
  if (!/^[+-]?\d+(?:\.0+)?$/.test(String(value).trim())) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= max ? number : null;
}

export function parseTargetDefaults(values) {
  const targets = {};
  for (const { key } of SUBJECTS) {
    const target = wholeNumber(values?.[key], 100);
    if (target === null) return null;
    targets[key] = target;
  }
  return targets;
}

export function resolveSimulationTargets(inputs) {
  const targets = {};
  const invalid = {};
  for (const { key } of SUBJECTS) {
    const input = inputs[key];
    if (input === undefined || input === '') continue;
    const value = wholeNumber(input, 100);
    if (value === null) invalid[key] = true;
    else targets[key] = value;
  }
  return { targets, invalid };
}

export function validateMock(draft) {
  const errors = {};
  const date = typeof draft?.date === 'string' ? draft.date.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000') ||
      new Date(date).toJSON()?.slice(0, 10) !== date) {
    errors.date = 'Enter a valid test date in YYYY-MM-DD format.';
  }
  let attempted = 0;
  const subjects = {};
  for (const { key, label } of SUBJECTS) {
    const input = draft?.subjects?.[key];
    const correct = wholeNumber(input?.correct, 25);
    const incorrect = wholeNumber(input?.incorrect, 25);
    const target = wholeNumber(input?.target, 100);
    if (correct === null || incorrect === null) {
      errors[key] = `${label} answer counts must be whole numbers from 0 to 25.`;
    } else if (correct + incorrect > 25) {
      errors[key] = `${label} has ${correct + incorrect}/25 answers. Reduce the total by ${correct + incorrect - 25}.`;
    } else if (target === null) {
      errors[key] = `${label} target must be a whole number from 0 to 100.`;
    }
    subjects[key] = { correct, incorrect, target };
    attempted += (correct ?? 0) + (incorrect ?? 0);
  }
  if (attempted === 0) errors.attempts = 'Enter at least one correct or incorrect answer.';
  const name = typeof draft?.name === 'string' ? draft.name.trim() : '';
  const notes = typeof draft?.notes === 'string' ? draft.notes.trim() : '';
  return {
    errors,
    record: { name: name || `Mock (${date})`, date, notes, subjects },
  };
}

export function accuracy(correct, attempted) {
  return attempted ? Math.round(correct / attempted * 10000) / 100 : 0;
}

export function evaluate(mock, targets = {}) {
  const rows = SUBJECTS.map(({ key, label, short }) => {
    const { correct, incorrect, target: savedTarget } = mock.subjects[key];
    const target = targets[key] ?? savedTarget;
    const attempted = correct + incorrect;
    const score = 4 * correct - incorrect;
    return {
      key, label, short, correct, incorrect, target, attempted, score,
      skipped: 25 - attempted, accuracy: accuracy(correct, attempted), gap: target - score,
    };
  });
  const sum = (field) => rows.reduce((total, row) => total + row[field], 0);
  const correct = sum('correct');
  const incorrect = sum('incorrect');
  const attempted = sum('attempted');
  const score = sum('score');
  const target = sum('target');
  const below = rows.filter((row) => row.gap > 0);
  return {
    rows, correct, incorrect, attempted, score, target, below,
    skipped: 75 - attempted, gross: 4 * correct, accuracy: accuracy(correct, attempted),
    delta: score - target, shortfall: below.reduce((total, row) => total + row.gap, 0),
    skipRecovery: incorrect, correctionGain: 5 * incorrect,
  };
}

function subjectAction(row) {
  const percent = row.accuracy.toFixed(1);
  if (row.incorrect >= 5 && row.accuracy < 75) {
    return { ...row, status: 'Review errors', tone: 'penalty',
      diagnosis: `${row.incorrect} wrong answers cost ${row.incorrect} marks at ${percent}% accuracy.`,
      action: 'Review each error and mark the questions you attempted with low confidence.' };
  }
  if (row.gap > 0 && row.accuracy >= 80 && row.attempted < 19) {
    const extra = Math.min(row.skipped, Math.max(2, Math.ceil(row.gap / 4)));
    return { ...row, status: 'Build pacing', tone: 'accent',
      diagnosis: `${percent}% accuracy across ${row.attempted}/25 attempts.`,
      action: `Try a 20-minute drill with medium-difficulty past questions. Aim for ${extra} additional correct answers.` };
  }
  if (row.gap > 0) {
    return { ...row, status: 'Close target gap', tone: 'warning',
      diagnosis: `${row.gap} marks below target, with ${percent}% accuracy across ${row.attempted} attempts.`,
      action: 'Pick two chapters from your missed questions and practise a mixed set before the next mock.' };
  }
  return { ...row, status: 'Target met', tone: 'success',
    diagnosis: row.gap === 0 ? 'Exactly on your saved target.' : `${-row.gap} marks above target.`,
    action: 'Use a short mixed revision set, then review any errors from this mock.' };
}

export function studyPlan(result) {
  const maxGap = Math.max(0, ...result.rows.map((row) => row.gap));
  const priorities = result.rows.filter((row) => row.gap === maxGap).map((row) => row.label).join(' and ');
  let heading = `Focus on ${priorities}`;
  let detail = `Your largest subject gap is ${maxGap} marks. Review the drills below before your next mock.`;
  if (!maxGap) {
    heading = 'All subject targets met';
    detail = 'Keep a short revision routine and look for any repeat errors.';
  } else if (result.incorrect >= 12 && result.accuracy < 78) {
    heading = 'Reduce marks lost to wrong answers';
    detail = `Wrong answers cost ${result.incorrect} marks. Start the review with ${priorities}.`;
  } else if (result.accuracy >= 82 && result.attempted / 75 < 0.72) {
    heading = 'Build pacing while protecting accuracy';
    detail = `You left ${result.skipped} questions unattempted. Start with a timed drill in ${priorities}.`;
  }
  return { heading, detail, subjects: result.rows.map(subjectAction) };
}

export const chronological = (mocks) => [...mocks].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

export function trend(mocks, metric) {
  const points = chronological(mocks).map((mock) => {
    const result = evaluate(mock);
    const value = metric === 'score' ? result.score : result[metric];
    return { ...mock, value, target: result.target };
  });
  return points.map((point, index) => ({
    ...point,
    average: index >= 2 ? (point.value + points[index - 1].value + points[index - 2].value) / 3 : null,
  }));
}
