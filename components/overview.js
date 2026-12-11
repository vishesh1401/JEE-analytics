import { chronological, evaluate, resolveSimulationTargets, studyPlan, SUBJECTS } from '../lib/analytics.js';
import Icon from './icon.js';

const percent = (number) => `${number.toFixed(1)}%`;
const signed = (number) => number > 0 ? `+${number}` : String(number).replace('-', '−');

export function displayDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(value.valueOf()) ? date : new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(value);
}

function ScoreLedger({ result, previous }) {
  const answers = [result.correct, result.incorrect, result.skipped];
  const marks = Array.from({ length: 75 }, (_, index) => {
    if (index < answers[0]) return 'correct';
    if (index < answers[0] + answers[1]) return 'incorrect';
    return 'skipped';
  });

  return (
    <section className="ledger" aria-labelledby="ledger-title">
      <div className="ledger-head">
        <div className="ledger-score">
          <h2 id="ledger-title">Net score</h2>
          <p className="score-number">{result.score}<span> / 300</span></p>
        </div>
        <div className="ledger-equation">
          <p><strong>{result.gross}</strong> earned <span>−</span> <strong>{result.incorrect}</strong> penalty</p>
          {previous !== undefined && <p className="score-change">{signed(result.score - previous)} marks since the previous mock</p>}
        </div>
      </div>
      <div className="ledger-detail">
        <div className="answer-strip" role="img" aria-label={`${answers[0]} correct, ${answers[1]} incorrect, ${answers[2]} skipped out of 75 questions`}>
          {marks.map((kind, index) => <span key={index} className={kind} />)}
        </div>
        <div className="ledger-legend" aria-hidden="true">
          <span><i className="correct" /><b>{answers[0]}</b> correct</span>
          <span><i className="incorrect" /><b>{answers[1]}</b> incorrect</span>
          <span><i className="skipped" /><b>{answers[2]}</b> skipped</span>
        </div>
      </div>
      <dl className="metrics">
        <div><dt>Accuracy</dt><dd>{percent(result.accuracy)}</dd><dd>{result.attempted}/75 attempted</dd></div>
        <div><dt>Marks lost</dt><dd className="ledger-penalty">{result.incorrect}</dd><dd>+{result.skipRecovery} if skipped</dd></div>
        <div><dt>Vs. target</dt><dd>{signed(result.delta)}</dd><dd>Goal {result.target}/300</dd></div>
      </dl>
    </section>
  );
}

function SubjectComparison({ rows }) {
  const min = Math.min(0, ...rows.map(({ score }) => score));
  const max = Math.max(100, ...rows.map(({ target }) => target));
  const position = (value) => (value - min) / (max - min) * 100;
  return (
    <section className="surface subject-comparison">
      <header className="section-title"><h2>Subject scores</h2><p>Actual marks against your target, out of 100.</p></header>
      {rows.map((row) => (
        <div className="subject-result" key={row.key}>
          <div><strong>{row.label}</strong><span>{row.score} / {row.target} target</span></div>
          <div className="subject-track" role="img" aria-label={`${row.label}: ${row.score} marks, target ${row.target}`}>
            <span className={row.score < 0 ? 'negative-bar' : ''} style={{
              left: `${position(Math.min(0, row.score))}%`,
              width: `${Math.abs(position(row.score) - position(0))}%`,
            }} />
            <i style={{ left: `${position(row.target)}%` }} />
          </div>
        </div>
      ))}
      <p className="chart-key"><i /> Score <i className="target-mark" /> Target</p>
    </section>
  );
}

function Breakdown({ result, notes }) {
  return (
    <section>
      <header className="section-title"><h2>Subject breakdown</h2></header>
      <div className="table-wrap surface" tabIndex={0} role="region" aria-label="Subject breakdown table">
        <table>
          <thead><tr>{['Subject', 'Correct', 'Wrong', 'Skipped', 'Marks lost', 'Score', 'Target', 'Vs. target', 'Accuracy', 'Attempted'].map((label) =>
            <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{[...result.rows, { ...result, label: 'Total', gap: -result.delta }].map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th><td>{row.correct}</td><td>{row.incorrect}</td><td>{row.skipped}</td>
              <td>{row.incorrect}</td><td>{row.score}</td><td>{row.target}</td><td>{signed(-row.gap)}</td>
              <td>{percent(row.accuracy)}</td><td>{row.attempted}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {notes && <div className="session-note"><h3>Session reflection</h3><p>{notes}</p></div>}
    </section>
  );
}

export default function Overview({ mock, history, whatIf, setWhatIf }) {
  const { targets, invalid } = resolveSimulationTargets(whatIf);
  const simulated = Object.keys(targets).length > 0;
  const result = evaluate(mock, targets);
  const plan = studyPlan(result);
  const ordered = chronological(history);
  const currentIndex = ordered.findIndex(({ id }) => id === mock.id);
  const prior = currentIndex > 0 ? evaluate(ordered[currentIndex - 1]).score : undefined;
  const period = currentIndex >= 0 ? ordered.slice(0, currentIndex + 1) : ordered;
  const previousScores = period.map((saved) => evaluate(saved).score);
  const recent = previousScores.slice(-3);
  return (
    <div className="overview">
      <div className="analysis-grid">
        <div className="score-column">
          <ScoreLedger result={result} previous={prior} />
          <details className="what-if surface">
            <summary><Icon name="tune" /> <span>Compare what-if targets</span>
              {simulated && <small>Simulation active</small>}<Icon name="chevron" />
            </summary>
            <div className="simulation">
              {SUBJECTS.map(({ key, label }) => (
                <label key={key}>{label} target
                  <input aria-label={`${label} what-if target`} type="number" min="0" max="100" step="1" inputMode="numeric"
                    aria-invalid={invalid[key] || undefined}
                    aria-describedby={invalid[key] ? `simulation-error-${key}` : undefined}
                    value={whatIf[key] ?? mock.subjects[key].target}
                    onChange={(event) => setWhatIf({ ...whatIf, [key]: event.target.value })} />
                  {invalid[key] && <span className="field-error" id={`simulation-error-${key}`}>Enter a whole number from 0 to 100.</span>}
                </label>
              ))}
              <button onClick={() => setWhatIf({})} disabled={Object.keys(whatIf).length === 0}>Reset simulation</button>
            </div>
            <p>What-if changes apply to this overview. Edit the mock in History to update its saved targets.</p>
          </details>
          <SubjectComparison rows={result.rows} />
        </div>
        <section className="study-plan surface">
          <header className="section-title"><h2>Study action plan</h2><p>{plan.heading}</p></header>
          <p className="plan-detail">{plan.detail}</p>
          <div>
            {plan.subjects.map((subject) => (
              <article className="study-action" key={subject.key}>
                <header><h3>{subject.label}</h3><span className={`${subject.tone}-text`}>{subject.status}</span></header>
                <p>{subject.diagnosis} {subject.action}</p>
              </article>
            ))}
          </div>
          {recent.length >= 2 && <p className="trend-note">{recent.length}-mock average {(
            recent.reduce((sum, score) => sum + score, 0) / recent.length
          ).toFixed(1)}/300 · Best {Math.max(...previousScores)}/300</p>}
        </section>
      </div>
      <Breakdown result={result} notes={mock.notes} />
    </div>
  );
}
