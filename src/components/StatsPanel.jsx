import { useState } from 'react';
import { getDb, money, fmtDate } from '../db.js';
import { t, tn, has } from '../i18n/index.js';
import { dayMonth } from '../i18n/dates.js';
import { computeStats, PERIODS, OCCUPANCY_DAYS } from '../stats.js';
import { ColumnChart, BarList } from './Charts.jsx';

const pct = (v) => v + '%';
const label = (prefix) => (k) => (has(prefix + k) ? t(prefix + k) : k);

export default function StatsPanel() {
  const db = getDb();
  const [days, setDays] = useState(30);
  const s = computeStats(db, days);

  return (
    <>
      <div className="toolbar">
        <div className="chips" role="group" aria-label={t('stats.period')}>
          {PERIODS.map((p) => (
            <button key={p} type="button" className="chip" aria-pressed={days === p} onClick={() => setDays(p)}>
              {t('stats.lastNDays', { n: p })}
            </button>
          ))}
        </div>
        <p className="muted stats-range">{t('bk.range', { from: fmtDate(s.from), to: fmtDate(s.today) })}</p>
      </div>

      <div className="stat-grid">
        <div className="stat"><span>{t('stats.revenue')}</span><strong>{money(s.revenue)}</strong>
          <small>{tn('n.payments', s.paidCount)}</small></div>
        <div className="stat"><span>{t('stats.avgCheck')}</span><strong>{money(Math.round(s.avgCheck))}</strong>
          <small>{t('stats.refunded', { sum: money(s.refunded) })}</small></div>
        <div className="stat"><span>{t('stats.newBookings')}</span><strong>{s.newBookings}</strong>
          <small>{t('stats.cancelRate', { n: s.cancelRate })}</small></div>
        <div className="stat"><span>{t('stats.occTonight')}</span><strong>{pct(s.occupancyTonight.value)}</strong>
          <small>{t('stats.roomsHeld', { n: s.occupancyTonight.held, of: s.sellable })}</small></div>
      </div>

      <div className="chart-grid-2">
        <ColumnChart
          title={t('stats.revenueByDay')}
          data={s.revenueByDay}
          fmt={money}
          axisLabel={dayMonth}
          tipLabel={fmtDate}
          keyLabel={t('stats.date')}
          valueLabel={t('stats.revenue')}
        />
        <ColumnChart
          title={t('stats.occupancyNext', { n: OCCUPANCY_DAYS })}
          data={s.occupancy}
          yMax={100}
          fmt={pct}
          axisLabel={dayMonth}
          tipLabel={fmtDate}
          keyLabel={t('stats.date')}
          valueLabel={t('stats.occupancy')}
        />
        <BarList
          title={t('stats.byRoomType')}
          data={s.byRoomType}
          fmt={money}
          label={(k) => k}
          keyLabel={t('stats.roomType')}
          valueLabel={t('stats.revenue')}
          emptyText={t('stats.noPayments')}
        />
        <BarList
          title={t('stats.byMethod')}
          data={s.byMethod}
          fmt={money}
          label={label('method.')}
          keyLabel={t('bk.payment')}
          valueLabel={t('stats.revenue')}
          emptyText={t('stats.noPayments')}
        />
        <BarList
          title={t('stats.byStatus')}
          data={s.byStatus}
          fmt={String}
          label={label('status.')}
          keyLabel={t('th.status')}
          valueLabel={t('stats.count')}
          emptyText={t('stats.noBookings')}
        />
        <div className="chart chart-note">
          <p className="chart-title">{t('stats.avgNights')}</p>
          <p className="chart-big">{s.avgNights ? s.avgNights.toFixed(1) : '—'}</p>
          <p className="muted">{t('stats.howCounted')}</p>
        </div>
      </div>
    </>
  );
}
