import { useEffect, useRef, useState } from 'react';
import { evaluate, trend } from '../lib/analytics.js';
import { displayDate } from './overview.js';
import Icon from './icon.js';

const METRICS = [['score', 'Score'], ['accuracy', 'Accuracy'], ['incorrect', 'Marks lost']];

function RecordCell({ label, children, className }) {
  return <td className={className} role="cell"><span className="mobile-label" aria-hidden="true">{label}</span>{children}</td>;
}

function TrendChart({ mocks, metric }) {
  const [selectedId, setSelectedId] = useState(null);
  const [size, setSize] = useState({ width: 800, height: 222 });
  const chart = useRef(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width > 0) setSize({ width, height: width < 480 ? 166 : 222 });
    });
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, []);

  const points = trend(mocks, metric);
  const selected = points.find(({ id }) => id === selectedId) ?? points.at(-1);
  const min = metric === 'score' ? Math.min(0, ...points.map(({ value }) => value)) : 0;
  const max = metric === 'score' ? 300 : metric === 'accuracy' ? 100 : Math.max(10, ...points.map(({ value }) => value));
  const { width, height } = size;
  const left = 36;
  const top = 12;
  const right = width - 14;
  const bottom = height - 27;
  const x = (index) => left + index / (points.length - 1) * (right - left);
  const y = (value) => top + (max - value) / (max - min) * (bottom - top);
  const line = (key) => points.flatMap((point, index) =>
    point[key] === null ? [] : [`${x(index)},${y(point[key])}`]).join(' ');
  const unit = metric === 'accuracy' ? '%' : ' marks';
  const number = (value) => Number(value.toFixed(1));
  const selectedIndex = points.indexOf(selected);
  function move(event) {
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const at = (point.x - left) / (right - left);
    setSelectedId(points[Math.max(0, Math.min(points.length - 1, Math.round(at * (points.length - 1))))].id);
  }
  return (
    <>
      <div className="trend-readout">
        <strong>{selected.name}</strong>
        <span>{displayDate(selected.date)} · {number(selected.value)}{unit}
          {metric === 'score' && ` · Target ${selected.target}`}
          {selected.average !== null && ` · Average ${number(selected.average)}${unit}`}
        </span>
      </div>
      <svg ref={chart} viewBox={`0 0 ${width} ${height}`} className="trend-chart" role="img" aria-label="Mock progression chart"
        onPointerMove={move} onClick={move}>
        <title>Mock progression in date order. Use the mock selector for individual values.</title>
        {[0, 1, 2, 3, 4].map((tick) => {
          const mark = max - tick / 4 * (max - min);
          return <g key={tick}><line x1={left} x2={right} y1={y(mark)} y2={y(mark)} className="chart-grid" />
            <text x={left - 8} y={y(mark) + 4} textAnchor="end">{number(mark)}</text></g>;
        })}
        {metric === 'score' && <polyline points={line('target')} className="series-target" />}
        {points.length >= 4 && <polyline points={line('average')} className="series-average" />}
        {points.length === 3 && <circle cx={x(2)} cy={y(points[2].average)} r="4.5" className="average-dot" />}
        <polyline points={line('value')} className="series-main" />
        {points.length <= 24 && points.map((point, index) => (
          <circle key={point.id} cx={x(index)} cy={y(point.value)} r="3" className="trend-dot" />
        ))}
        <line x1={x(selectedIndex)} x2={x(selectedIndex)} y1={top} y2={bottom} className="chart-guide" />
        <circle cx={x(selectedIndex)} cy={y(selected.value)} r="5.5" className="selected-dot" />
        <text x={left} y={height - 5}>Oldest</text><text x={right} y={height - 5} textAnchor="end">Newest</text>
      </svg>
      <div className="trend-controls">
        <div className="chart-key"><i /> Result {metric === 'score' && <><i className="line-target" /> Target</>}
          {points.length >= 3 && <><i className="line-average" /> 3-mock average</>}</div>
        <label>Chart mock
          <select value={selected.id} onChange={(event) => setSelectedId(Number(event.target.value))}>
            {points.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      </div>
    </>
  );
}

export default function History({ mocks, busy, onOpen, onEdit, onDelete, onImport, onExport, exportUrl, onImportGuest, onImportPreviousProfile, onNew }) {
  const [metric, setMetric] = useState('score');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [file, setFile] = useState(null);
  const selected = mocks.find(({ id }) => id === pendingDelete);
  const keepButton = useRef(null);
  const deleteTrigger = useRef(null);
  const recordsHeading = useRef(null);

  useEffect(() => {
    if (pendingDelete !== null) keepButton.current?.focus();
  }, [pendingDelete]);

  return (
    <div className="history">
      <section className="surface trend-panel">
        <header className="section-title row-title">
          <div><h2>Mock progression</h2><p>Track performance across your saved tests.</p></div>
          {mocks.length >= 2 && <div className="segment" role="group" aria-label="Trend metric">
            {METRICS.map(([key, label]) => <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}>{label}</button>)}
          </div>}
        </header>
        {mocks.length >= 2 ? <TrendChart mocks={mocks} metric={metric} /> : (
          <p className="quiet-text">{mocks.length ? 'Log one more mock to see your progression.' : 'Log two mocks or import past results to see your progression.'}</p>
        )}
      </section>
      <section>
        <header className="section-title row-title">
          <div><h2 ref={recordsHeading} tabIndex={-1}>Saved mocks</h2><p>{mocks.length} {mocks.length === 1 ? 'record' : 'records'}</p></div>
          <button onClick={onNew}>Log a mock</button>
        </header>
        {selected && <div className="confirm surface" role="group" aria-labelledby="delete-prompt">
          <p id="delete-prompt"><strong>Delete {selected.name}?</strong> This removes the record from your history.</p>
          <div className="actions">
            <button ref={keepButton} disabled={busy} onClick={() => {
              setPendingDelete(null);
              deleteTrigger.current?.focus();
            }}>Keep mock</button>
            <button className="danger-button" disabled={busy} onClick={async () => {
              if (await onDelete(selected.id)) {
                setPendingDelete(null);
                recordsHeading.current?.focus();
              } else {
                requestAnimationFrame(() => keepButton.current?.focus());
              }
            }}>Confirm delete</button>
          </div>
        </div>}
        {mocks.length > 0 && (
          <div className="surface table-wrap history-records" role="region" aria-label="Saved mock records" tabIndex={0}>
            <table role="table">
              <thead role="rowgroup"><tr role="row">{['Mock', 'Date', 'Score', 'Target', 'Lost', 'Accuracy', 'Phy', 'Chem', 'Math', 'Actions'].map((column) =>
                <th key={column} scope="col" role="columnheader">{column}</th>)}</tr></thead>
              <tbody role="rowgroup">{mocks.map((mock) => {
                const result = evaluate(mock);
                return <tr key={mock.id} role="row">
                  <th scope="row" role="rowheader"><button className="text-button" onClick={() => onOpen(mock.id)}>{mock.name}</button></th>
                  <RecordCell label="Date" className="record-date">{displayDate(mock.date)}</RecordCell>
                  <RecordCell label="Score"><span><strong>{result.score}</strong>/300</span></RecordCell>
                  <RecordCell label="Target">{result.target}</RecordCell>
                  <RecordCell label="Lost">{result.incorrect}</RecordCell>
                  <RecordCell label="Accuracy">{result.accuracy.toFixed(1)}%</RecordCell>
                  {result.rows.map(({ key, label, score }) => <RecordCell key={key} label={label}>{score}</RecordCell>)}
                  <td className="record-actions" role="cell"><div className="table-actions">
                    <button onClick={() => onEdit(mock)} aria-label={`Edit ${mock.name}`}>Edit</button>
                    <button onClick={(event) => {
                      deleteTrigger.current = event.currentTarget;
                      setPendingDelete(mock.id);
                    }} aria-label={`Delete ${mock.name}`}>Delete</button>
                  </div></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
      </section>
      <section className="import-panel surface">
        <div><h2>Import &amp; export</h2><p>Bring in a UTF-8 CSV or export your history for a backup. An empty export gives you the column headers.</p></div>
        <form onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          if (file && await onImport(file)) { setFile(null); form.reset(); }
        }}>
          <label>CSV file<input type="file" accept=".csv,text/csv" onChange={(event) => setFile(event.target.files[0] ?? null)} /></label>
          <div className="actions">
            {onExport ? (
              <button type="button" onClick={onExport} disabled={busy}><Icon name="download" />Export CSV</button>
            ) : (
              <a className="button" href={exportUrl} download><Icon name="download" />Export CSV</a>
            )}
            <button className="primary" disabled={!file || busy} type="submit"><Icon name="upload" />Import CSV</button>
          </div>
        </form>
      </section>
      {onImportGuest && <section className="import-panel surface">
        <div><h2>Bring your browser mocks</h2><p>Copy mocks from this browser into your synced account.</p></div>
        <div className="actions">
          <button onClick={onImportGuest} disabled={busy}>Copy guest mocks</button>
          <button onClick={onImportPreviousProfile} disabled={busy}>Copy previous profile mocks</button>
        </div>
      </section>}
    </div>
  );
}
