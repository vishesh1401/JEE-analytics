import { applyTargetPreset, PRESETS, selectedTargetPreset, SUBJECTS } from '../lib/analytics.js';

export default function MockForm({ draft, onChange, editing, busy, analysis, attempted, errors, onSave, onPreview, onReset, onSaveTargetDefaults, canSaveTargetDefaults }) {
  const change = (field, value) => onChange({ ...draft, [field]: value });
  const changeSubject = (key, field, value) => onChange({
    ...draft,
    ...(field === 'target' ? { targetPreset: 'custom' } : {}),
    subjects: { ...draft.subjects, [key]: { ...draft.subjects[key], [field]: value } },
  });
  const activePreset = selectedTargetPreset(draft);

  return (
    <form className="logger" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <fieldset disabled={busy}>
        <div className="form-meta surface">
          <label>Mock title<input type="text" placeholder="e.g. Full Syllabus Mock 07" value={draft.name} onChange={(event) => change('name', event.target.value)} /></label>
          <label>Test date<input type="date" value={draft.date} onChange={(event) => change('date', event.target.value)} required /></label>
          <div className="target-preference">
            <label>Target preset
              <select value={activePreset} onChange={(event) => onChange(applyTargetPreset(draft, event.target.value))}
                aria-describedby={activePreset === 'custom' ? 'custom-target-hint' : undefined}>
                <option value="custom">Custom</option>
                {PRESETS.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
              </select>
            </label>
            {activePreset === 'custom' && <>
              <p className="muted" id="custom-target-hint">Set a target from 0 to 100 for each subject below.</p>
              <button type="button" onClick={onSaveTargetDefaults} disabled={!canSaveTargetDefaults}>Save as default</button>
            </>}
          </div>
        </div>
        <div className="logger-body">
          <section className="subject-entry surface" aria-labelledby="answer-counts">
            <header className="section-title"><h2 id="answer-counts">Answer counts</h2><p>Up to 25 questions in each subject.</p></header>
            {SUBJECTS.map(({ key, label }) => {
              const { correct, incorrect } = draft.subjects[key];
              const score = Number(correct) * 4 - Number(incorrect);
              const count = Number(correct) + Number(incorrect);
              return (
                <fieldset key={key} className="subject-fields" aria-describedby={errors[key] ? `error-${key}` : undefined}>
                  <legend>{label}</legend>
                  <div className="subject-inputs">
                    <div className="count-grid">
                      {[['correct', 'Correct', 25], ['incorrect', 'Incorrect', 25], ['target', 'Target', 100]].map(([field, caption, max]) =>
                        <label key={field}>{caption}
                          <input type="number" inputMode="numeric" min="0" max={max} step="1" required
                            aria-label={`${label} ${caption.toLowerCase()}`}
                            aria-describedby={errors[key] ? `error-${key}` : undefined}
                            value={draft.subjects[key][field]}
                            onChange={(event) => changeSubject(key, field, event.target.value)} />
                        </label>
                      )}
                    </div>
                    {errors[key] ? <p id={`error-${key}`} className="field-error">{errors[key]}</p> : (
                      <p className="subject-live">
                        <strong>{score}<small> / 100</small></strong>
                        <span>{count}/25 attempted · {25 - count} skipped</span>
                      </p>
                    )}
                  </div>
                </fieldset>
              );
            })}
          </section>
          <aside className="logger-aside">
            <section className="live-result" aria-labelledby="live-result-title">
              <h2 id="live-result-title">Current score</h2>
              {analysis ? (
                <><p className="score-number">{analysis.score}<span> / 300</span></p>
                  <p>{analysis.attempted}/75 attempted · {analysis.incorrect} marks lost</p></>
              ) : <p>{attempted ? 'Resolve the highlighted fields to continue.' : 'Enter at least one correct or incorrect answer to begin.'}</p>}
            </section>
            <label className="notes-label">Session reflection <span className="muted">Optional</span>
              <textarea value={draft.notes} onChange={(event) => change('notes', event.target.value)} rows={4}
                placeholder="What would you do differently in the next mock?" />
            </label>
          </aside>
        </div>
        {errors.date && draft.date && <p className="field-error">{errors.date}</p>}
        <div className="form-footer">
          <div className="actions">
            <button type="button" onClick={onReset}>{editing ? 'Cancel edit' : 'Clear inputs'}</button>
            {!editing && <button type="button" onClick={onPreview} disabled={!analysis}>Preview</button>}
            <button className="primary" type="submit" disabled={!analysis || busy}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Save mock'}
            </button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
