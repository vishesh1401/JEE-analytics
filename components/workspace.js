'use client';

import { useEffect, useRef, useState } from 'react';
import { evaluate, mockDraft, newDraft, parseTargetDefaults, selectedTargetPreset, SUBJECTS, validateMock } from '../lib/analytics.js';
import { browserProfile } from '../lib/browser-profile.js';
import { ACCOUNT_MAX_CSV_BYTES } from '../lib/csv-limits.js';
import MockForm from './mock-form.js';
import Overview, { displayDate } from './overview.js';
import History from './history.js';
import Icon from './icon.js';

const GUEST_PROFILE = browserProfile();
const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MODES = [['overview', 'Overview'], ['log', 'Log mock'], ['history', 'History']];

function today() {
  return new Date().toLocaleDateString('sv-SE');
}

async function request(url, options) {
  const response = await fetch(url, options);
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'Could not complete this action.');
    error.details = data.details;
    throw error;
  }
  return data;
}

function hasMockEntries(draft) {
  return Boolean(draft.name || draft.notes || SUBJECTS.some(({ key }) =>
    draft.subjects[key].correct !== '0' || draft.subjects[key].incorrect !== '0'));
}

function orderNewest(mocks) {
  return [...mocks].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export default function Workspace({
  initialMocks, browserStorage = false, profile = GUEST_PROFILE, accountControl = null, signedIn = false, cloudStorage = false,
}) {
  const { draftKey, historyKey, targetDefaultsKey } = profile;
  const mocksUrl = cloudStorage ? '/api/account/mocks' : '/api/mocks';
  const [mocks, setMocks] = useState(initialMocks);
  const [mode, setMode] = useState('overview');
  const [activeId, setActiveId] = useState(initialMocks[0]?.id);
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState(() => newDraft());
  const [defaultTargets, setDefaultTargets] = useState(null);
  const [edit, setEdit] = useState(null);
  const [simulations, setSimulations] = useState({});
  const [dark, setDark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(browserStorage || cloudStorage);
  const [notice, setNotice] = useState(null);
  const heading = useRef(null);
  const working = useRef(false);
  const editor = edit?.draft ?? draft;
  const targetValues = parseTargetDefaults(Object.fromEntries(SUBJECTS.map(({ key }) => [key, editor.subjects[key].target])));
  const { record, errors } = validateMock(editor);
  const analysis = Object.keys(errors).length ? null : evaluate(record);
  const active = preview ?? mocks.find(({ id }) => id === activeId) ?? mocks[0];
  const activeKey = active?.id ?? 'preview';

  useEffect(() => {
    const date = today();
    let saved;
    let defaults = null;
    try {
      if (!cloudStorage) {
        defaults = parseTargetDefaults(JSON.parse(localStorage.getItem(targetDefaultsKey)));
        setDefaultTargets(defaults);
      }
    } catch { /* Start with the built-in targets. */ }
    try {
      saved = JSON.parse(localStorage.getItem(draftKey));
      setDark(localStorage.getItem('jee-theme') === 'dark');
    } catch { /* Browser storage may be unavailable. */ }
    if (typeof saved?.name === 'string' && typeof saved.date === 'string' &&
        typeof saved.notes === 'string' && SUBJECTS.every(({ key }) => saved.subjects?.[key])) {
      setDraft(saved);
    } else {
      setDraft(newDraft(date, defaults));
    }
  }, [cloudStorage, draftKey, targetDefaultsKey]);

  useEffect(() => {
    if (!browserStorage && !cloudStorage) return;
    let current = true;
    const history = cloudStorage
      ? request(mocksUrl, { cache: 'no-store' })
      : import('../lib/browser-storage.js').then(async ({ listBrowserMocks }) => ({
        mocks: await listBrowserMocks(historyKey),
      }));
    history.then((stored) => {
      if (!current) return;
      setMocks(orderNewest(stored.mocks));
      if (cloudStorage) {
        const defaults = parseTargetDefaults(stored.defaultTargets);
        setDefaultTargets(defaults);
        setDraft((currentDraft) => hasMockEntries(currentDraft)
          ? currentDraft : newDraft(currentDraft.date || today(), defaults));
      }
    }).catch(() => {
      if (current) setNotice({
        error: true,
        title: cloudStorage ? 'Could not open synced history. Reload to try again.'
          : 'Could not open browser history. Check that this site can use browser storage.',
      });
    }).finally(() => { if (current) setLoadingHistory(false); });
    return () => { current = false; };
  }, [browserStorage, cloudStorage, historyKey, mocksUrl]);

  function setNewDraft(next) {
    setDraft(next);
    try { localStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* Keep the in-memory draft. */ }
  }

  async function rememberTargets(targets) {
    if (cloudStorage) {
      const saved = await request('/api/account/targets', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(targets),
      });
      setDefaultTargets(saved);
      return true;
    }
    setDefaultTargets(targets);
    try {
      localStorage.setItem(targetDefaultsKey, JSON.stringify(targets));
      return true;
    } catch {
      return false;
    }
  }

  function saveTargetDefaults() {
    if (!targetValues) return;
    void perform(async () => {
      const stored = await rememberTargets(targetValues);
      if (edit && !hasMockEntries(draft)) setNewDraft(newDraft(draft.date || today(), targetValues));
      setNotice(stored ? { title: cloudStorage ? 'Default targets saved on your account.' : 'Default targets saved for future mocks in this browser.' } : {
        error: true, title: 'Browser storage is unavailable. These defaults are available until you close or reload this page.',
      });
      window.scrollTo({ top: 0 });
    });
  }

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('jee-theme', next ? 'dark' : 'light'); } catch { /* Theme remains active. */ }
  }

  function navigate(next) {
    setMode(next);
    setNotice(null);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function changeMock(id) {
    setPreview(null);
    setActiveId(id);
    setNotice(null);
  }

  function showMock(id) {
    changeMock(id);
    navigate('overview');
  }

  function beginEdit(mock) {
    setEdit({ id: mock.id, draft: mockDraft(mock) });
    navigate('log');
  }

  async function perform(work) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setNotice(null);
    try {
      await work();
      return true;
    } catch (error) {
      setNotice({ error: true, title: error.message, details: error.details });
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function save() {
    if (!analysis) return;
    const edited = edit !== null;
    const url = edited ? `${mocksUrl}/${edit.id}` : mocksUrl;
    void perform(async () => {
      const saved = browserStorage
        ? await (await import('../lib/browser-storage.js')).saveBrowserMock(historyKey, record, edit?.id)
        : await request(url, {
          method: edited ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      setMocks((previous) => orderNewest([saved, ...previous.filter(({ id }) => id !== saved.id)]));
      setSimulations((previous) => ({ ...previous, [saved.id]: {} }));
      const remember = !edited && selectedTargetPreset(draft) === 'custom' &&
        (!cloudStorage || SUBJECTS.some(({ key }) => defaultTargets?.[key] !== targetValues[key]));
      let stored = true;
      if (remember) {
        try { stored = await rememberTargets(targetValues); } catch { stored = false; }
      }
      if (edited) setEdit(null);
      else setNewDraft(newDraft(today(), remember && (stored || !cloudStorage) ? targetValues : defaultTargets));
      showMock(saved.id);
      setNotice({
        title: edited ? 'Mock updated.' : remember && stored ? 'Mock saved. Custom targets will prefill future mocks.' : 'Mock saved to History.',
        details: stored ? undefined : [cloudStorage ? 'Could not sync default targets. Use Save as default to try again.'
          : 'Browser storage is unavailable. Default targets are available until you close or reload this page.'],
      });
    });
  }

  function previewMock() {
    if (!analysis) return;
    setSimulations((previous) => ({ ...previous, preview: {} }));
    setPreview({ ...record, name: draft.name.trim() || `Preview (${draft.date})` });
    navigate('overview');
  }

  function removeMock(id) {
    return perform(async () => {
      if (browserStorage) await (await import('../lib/browser-storage.js')).deleteBrowserMock(historyKey, id);
      else await request(`${mocksUrl}/${id}`, { method: 'DELETE' });
      setMocks((previous) => previous.filter((mock) => mock.id !== id));
      if (activeId === id) setActiveId(undefined);
      if (edit?.id === id) setEdit(null);
      setNotice({ title: 'Mock deleted.' });
    });
  }

  async function importMockFile(file) {
    const limit = cloudStorage ? ACCOUNT_MAX_CSV_BYTES : MAX_CSV_BYTES;
    if (file.size > limit) throw new Error(`Choose a CSV of ${limit / 1024 / 1024} MB or less.`);
    const result = browserStorage
      ? await (await import('../lib/browser-storage.js')).importBrowserMocks(historyKey, file)
      : await request(`${mocksUrl}/csv`, {
        method: 'POST', headers: { 'Content-Type': 'text/csv' }, body: file,
      });
    const { added, skipped } = result;
    if (browserStorage) setMocks(orderNewest(result.mocks));
    else if (added) {
      try {
        const refreshed = await request(mocksUrl, { cache: 'no-store' });
        setMocks(orderNewest(cloudStorage ? refreshed.mocks : refreshed));
      } catch {
        setNotice({ title: `Imported ${added} mock(s). Reload to view the refreshed history.` });
        return;
      }
    }
    setNotice({ title: `Imported ${added} mock(s). Skipped ${skipped} exact duplicate(s).` });
  }

  function importFile(file) {
    return perform(() => importMockFile(file));
  }

  function importSavedBrowserMocks(key) {
    return perform(async () => {
      const { listBrowserMocks } = await import('../lib/browser-storage.js');
      const saved = await listBrowserMocks(key);
      if (!saved.length) {
        setNotice({ title: 'No mocks found in that browser history.' });
        return;
      }
      const { exportMockCsv } = await import('../lib/csv.js');
      await importMockFile(new Blob([exportMockCsv(saved)], { type: 'text/csv' }));
    });
  }

  function exportHistory() {
    return perform(async () => {
      await (await import('../lib/browser-storage.js')).downloadBrowserMocks(historyKey);
    });
  }

  const title = mode === 'log' ? edit ? 'Edit mock' : 'Log a mock' : mode === 'history' ? 'Mock history' : 'Performance overview';
  const description = mode === 'log' ? 'Enter your answer counts and check the score as you go.' :
    mode === 'history' ? 'Review past tests and see how your results are changing.' :
      active ? 'Review your marks, target gaps, and what to practise next.' : 'Start with a recent mock or import your existing results.';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace">Skip to main content</a>
      <header className="rail">
        <button className="brand" onClick={() => navigate('overview')}>
          <span className="brand-mark"><Icon name="brand" /></span>
          <span>JEE Analytics</span>
        </button>
        <nav aria-label="Workspace">
          {MODES.map(([key, caption]) => (
            <button key={key} onClick={() => navigate(key)} aria-current={key === mode ? 'page' : undefined}>
              <Icon name={key} /><span>{caption}</span>
              <span className="nav-indicator"><Icon name="chevron" /></span>
            </button>
          ))}
        </nav>
        <button className="theme-switch" aria-pressed={dark} onClick={toggleTheme}>
          <Icon name={dark ? 'moon' : 'sun'} />
          <span>Dark mode</span>
        </button>
      </header>
      <main className="workspace" id="workspace" tabIndex={-1}>
        <div className="page-heading">
          <div>
            <h1 ref={heading} tabIndex={-1}>{title}</h1>
            <p>{description}</p>
          </div>
          {(accountControl || (mode === 'overview' && active)) && (
            <div className="actions">
              {accountControl}
              {mode === 'overview' && active && <button className="primary" onClick={() => {
                setEdit(null);
                navigate('log');
              }}><Icon name="plus" />Log mock</button>}
            </div>
          )}
        </div>
        {loadingHistory && <p className="notice" role="status">{cloudStorage ? 'Opening synced history…' : 'Opening your browser history…'}</p>}
        {notice && <div className={`notice ${notice.error ? 'error-notice' : ''}`} role={notice.error ? 'alert' : 'status'}>
          <p>{notice.title}</p>
          {!!notice.details?.length && <ul>{notice.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
        </div>}
        <div className="view-content" key={mode}>
          {mode === 'overview' && !loadingHistory && (active ? <>
            <div className="mock-context">
              {preview ? <>
                <div><strong>{preview.name}</strong><p>Unsaved preview · {displayDate(preview.date)}</p></div>
                <button onClick={() => setPreview(null)}>Exit preview</button>
              </> : <>
                <label>Reviewing mock
                  <select value={active.id} onChange={(event) => changeMock(Number(event.target.value))}>
                    {mocks.map((mock) => <option key={mock.id} value={mock.id}>{mock.name}</option>)}
                  </select>
                </label>
                <div className="context-date"><strong>{displayDate(active.date)}</strong><span>{mocks.length} saved {mocks.length === 1 ? 'mock' : 'mocks'}</span></div>
              </>}
            </div>
            <Overview key={activeKey} mock={active} history={mocks} whatIf={simulations[activeKey] ?? {}}
              setWhatIf={(values) => setSimulations((previous) => ({ ...previous, [activeKey]: values }))} />
          </> : (
            <section className="empty-state surface">
              <h2>Log your first mock</h2>
              <p>Enter your correct and incorrect answers for Physics, Chemistry, and Mathematics to get a score and a study plan.</p>
              <div className="actions"><button className="primary" onClick={() => navigate('log')}><Icon name="plus" />Log mock</button>
                <button onClick={() => navigate('history')}>Import past results</button></div>
            </section>
          ))}
          {mode === 'log' && <MockForm draft={editor} editing={edit !== null} busy={busy || loadingHistory} analysis={analysis} errors={errors}
            attempted={SUBJECTS.some(({ key }) => Number(editor.subjects[key].correct) + Number(editor.subjects[key].incorrect) > 0)}
            onChange={(next) => edit ? setEdit({ ...edit, draft: next }) : setNewDraft(next)}
            onSave={save} onPreview={previewMock} onSaveTargetDefaults={saveTargetDefaults}
            canSaveTargetDefaults={targetValues !== null}
            onReset={() => { if (edit) { setEdit(null); navigate('history'); } else setNewDraft(newDraft(today(), defaultTargets)); }} />}
          {mode === 'history' && <History mocks={mocks} busy={busy || loadingHistory} onExport={browserStorage ? exportHistory : undefined} onOpen={showMock} onEdit={beginEdit} onDelete={removeMock}
            onImport={importFile} exportUrl={`${mocksUrl}/csv`}
            onImportGuest={cloudStorage ? () => importSavedBrowserMocks(GUEST_PROFILE.historyKey) : undefined}
            onImportPreviousProfile={cloudStorage ? () => importSavedBrowserMocks(historyKey) : undefined}
            onNew={() => { setEdit(null); navigate('log'); }} />}
        </div>
        <footer className="workspace-footer">
          <strong>JEE Main marking</strong>
          <span><b>+4</b> correct</span><span><b>−1</b> incorrect</span><span><b>0</b> skipped</span>
          <span>75 questions · 300 marks</span>
          {cloudStorage && <span>Signed in. Mocks and default targets sync across devices.</span>}
          {browserStorage && <span>{signedIn ? 'Signed in. This profile saves mocks in this browser.' : 'Mocks are saved in this browser.'}</span>}
          <a href="/privacy">Privacy policy</a>
          <a href="/terms">Terms of service</a>
        </footer>
      </main>
    </div>
  );
}
