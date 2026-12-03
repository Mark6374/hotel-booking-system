/* Small hand-made charts for the staff statistics tab (no chart library).
   One series each, drawn in var(--primary); text stays in the page's ink colours.
   Every chart has a hover/keyboard tooltip and a "show as table" view. */

import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/index.js';

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver !== 'function') return undefined;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/* 0, 25, 50 … : a round step so there are at most 4 gridlines. */
function niceMax(max) {
  if (max <= 0) return { top: 1, step: 1 };
  const raw = max / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw);
  return { top: Math.ceil(max / step) * step, step };
}

/* A column with a 4px rounded top and a square foot on the baseline. */
function columnPath(x, y, w, h) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function TableView({ rows, keyLabel, valueLabel }) {
  return (
    <details className="chart-table">
      <summary>{t('stats.asTable')}</summary>
      <div className="tbl-wrap">
        <table>
          <thead><tr><th>{keyLabel}</th><th className="num">{valueLabel}</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.key}><td>{r.label}</td><td className="num">{r.value}</td></tr>)}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/* Vertical columns over time.
   data: [{ key, value }]; axisLabel(key) is the short x label, tipLabel(key) the tooltip title. */
export function ColumnChart({ data, title, fmt, axisLabel, tipLabel, yMax, keyLabel, valueLabel, height = 220 }) {
  const [wrapRef, width] = useWidth();
  const [active, setActive] = useState(null);

  const pad = { top: 12, right: 8, bottom: 26, left: 56 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const max = yMax != null ? yMax : Math.max(0, ...data.map((d) => d.value));
  const { top, step } = yMax != null ? { top: yMax, step: yMax / 4 } : niceMax(max);
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(24, band * 0.7));
  const y = (v) => pad.top + plotH - (plotH * v) / top;
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const every = Math.max(1, Math.ceil(56 / Math.max(band, 1)));   // keep x labels ~56px apart

  function onKey(e) {
    if (!data.length) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      setActive((i) => (i == null ? (dir > 0 ? 0 : data.length - 1) : Math.min(data.length - 1, Math.max(0, i + dir))));
    } else if (e.key === 'Escape') {
      setActive(null);
    }
  }

  const a = active != null ? data[active] : null;
  const tipX = a ? pad.left + band * active + band / 2 : 0;

  return (
    <figure className="chart">
      <figcaption className="chart-title">{title}</figcaption>
      <div className="chart-plot" ref={wrapRef} tabIndex={0} role="img"
        aria-label={title + '. ' + t('stats.keysHint')}
        onKeyDown={onKey} onBlur={() => setActive(null)} onMouseLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} className="chart-grid" />
                <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="chart-axis">{fmt(v)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.left + band * i + (band - barW) / 2;
              return (
                <g key={d.key}>
                  <path d={columnPath(x, y(d.value), barW, y(0) - y(d.value))}
                    className={'chart-bar' + (active != null && active !== i ? ' dim' : '')} />
                  {i % every === 0 && (
                    <text x={pad.left + band * i + band / 2} y={height - 8} textAnchor="middle" className="chart-axis">{axisLabel(d.key)}</text>
                  )}
                  {/* hit target: the whole band, taller than the bar */}
                  <rect x={pad.left + band * i} y={pad.top} width={band} height={plotH} fill="transparent"
                    onMouseEnter={() => setActive(i)} />
                </g>
              );
            })}
          </svg>
        )}
        {a && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(tipX, 70), width - 70), top: Math.max(0, y(a.value) - 8) }}>
            <span>{tipLabel(a.key)}</span>
            <strong>{fmt(a.value)}</strong>
          </div>
        )}
      </div>
      <TableView keyLabel={keyLabel} valueLabel={valueLabel}
        rows={data.map((d) => ({ key: d.key, label: tipLabel(d.key), value: fmt(d.value) }))} />
    </figure>
  );
}

/* Horizontal bars with the name and value written next to each bar. */
export function BarList({ data, title, fmt, label, keyLabel, valueLabel, emptyText }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const share = (v) => (total ? Math.round((100 * v) / total) : 0);
  return (
    <figure className="chart">
      <figcaption className="chart-title">{title}</figcaption>
      {total === 0 ? <p className="muted chart-empty">{emptyText}</p> : (
        <ul className="bar-list">
          {data.map((d) => (
            <li key={d.key}>
              <span className="bar-name" title={label(d.key)}>{label(d.key)}</span>
              <span className="bar-track" aria-hidden="true" title={label(d.key) + ': ' + fmt(d.value) + ' (' + share(d.value) + '%)'}>
                {d.value > 0 && <span className="bar-fill" style={{ width: Math.max(1, (100 * d.value) / max) + '%' }} />}
              </span>
              <span className="bar-value">{fmt(d.value)} <small>{share(d.value)}%</small></span>
            </li>
          ))}
        </ul>
      )}
      <TableView keyLabel={keyLabel} valueLabel={valueLabel}
        rows={data.map((d) => ({ key: d.key, label: label(d.key), value: fmt(d.value) + ' (' + share(d.value) + '%)' }))} />
    </figure>
  );
}
