import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { fmtDate } from '../db.js';
import { t, tn } from '../i18n/index.js';

/* Admin -> AI assistant: what guests ask most, and where the assistant answers badly (👎).
   Backend: booking/assistant_stats.py. No names or IP addresses are stored, only the questions. */
const PERIODS = [7, 30, 90, 0];
const TOPICS = ['availability', 'prices', 'cancellation', 'booking', 'checkin', 'location', 'neighborhood', 'rooms', 'hotel', 'other'];

function topicName(topic) {
  return TOPICS.indexOf(topic) !== -1 ? t('aist.topic.' + topic) : topic;
}

export default function AdminAssistant() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(0);         // answer_id of the disliked answer shown in full

  useEffect(() => {
    let alive = true;
    setError('');
    api('/admin/assistant-stats/?days=' + days)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [days]);

  const periods = (
    <div className="chips" role="group" aria-label={t('aist.period')}>
      {PERIODS.map((d) => (
        <button key={d} type="button" className="chip" aria-pressed={days === d} onClick={() => setDays(d)}>
          {d ? t('aist.lastDays', { n: d }) : t('aist.allTime')}
        </button>
      ))}
    </div>
  );

  if (error) return <>{periods}<p className="tx-box tx-fail" role="alert">{error}</p></>;
  if (!data) return <>{periods}<p className="muted">{t('common.loading')}</p></>;

  const maxTopic = Math.max(1, ...data.topics.map((x) => x.count));
  const maxDay = Math.max(1, ...data.per_day.map((x) => x.count));
  const share = (n) => (data.rated ? Math.round((n / data.rated) * 100) + '%' : '–');

  return (
    <div className="aist">
      {periods}
      <div className="stat-grid">
        <div className="stat"><span>{t('aist.questions')}</span><strong>{data.total}</strong></div>
        <div className="stat"><span>{t('aist.rated')}</span><strong>{data.rated}</strong>
          <small className="muted">{data.total ? Math.round((data.rated / data.total) * 100) + '% ' + t('aist.ofAnswers') : ''}</small></div>
        <div className="stat"><span>👍 {t('aist.good')}</span><strong>{share(data.up)}</strong><small className="muted">{data.up}</small></div>
        <div className="stat"><span>👎 {t('aist.bad')}</span><strong>{share(data.down)}</strong><small className="muted">{data.down}</small></div>
      </div>

      {!data.total ? (
        <p className="empty">{t('aist.none')}</p>
      ) : (
        <>
          <div className="two-col">
            <section className="panel">
              <h3>{t('aist.byTopic')}</h3>
              <ul className="bars">
                {data.topics.map((x) => (
                  <li key={x.topic}>
                    <span className="bar-label">{topicName(x.topic)}
                      <small>{x.up || x.down ? ' 👍 ' + x.up + ' · 👎 ' + x.down : ''}</small></span>
                    <span className="bar-track"><span className={'bar-fill' + (x.down > x.up ? ' bar-bad' : '')} style={{ width: (x.count / maxTopic * 100) + '%' }}></span></span>
                    <strong>{x.count}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel">
              <h3>{t('aist.top')}</h3>
              <ol className="aist-top">
                {data.top_questions.map((q) => (
                  <li key={q.question}><span>{q.question}</span><strong>{q.count > 1 ? '×' + q.count : ''}</strong></li>
                ))}
              </ol>
            </section>
          </div>

          {data.per_day.length > 1 && (
            <section className="panel">
              <h3>{t('aist.perDay')}</h3>
              <div className="aist-days" role="img" aria-label={t('aist.perDay')}>
                {data.per_day.map((d) => (
                  <span key={d.date} className="aist-day" title={fmtDate(d.date) + ': ' + d.count}
                    style={{ height: Math.max(4, (d.count / maxDay) * 100) + '%' }}></span>
                ))}
              </div>
            </section>
          )}

          <section className="panel">
            <h3>{t('aist.disliked', { n: data.down })}</h3>
            <p className="hint">{t('aist.dislikedHint')}</p>
            {!data.disliked.length ? (
              <p className="muted">{t('aist.noDislikes')}</p>
            ) : (
              <ul className="aist-bad">
                {data.disliked.map((a) => (
                  <li key={a.answer_id}>
                    <div className="aist-bad-head">
                      <span className="role-chip">{topicName(a.topic)}</span>
                      <span className="muted">{fmtDate(a.created_at.slice(0, 10))} · {a.lang.toUpperCase()}</span>
                    </div>
                    <p><strong>{t('aist.q')}</strong> {a.question}</p>
                    <p className={open === a.answer_id ? '' : 'clamp'}><strong>{t('aist.a')}</strong> {a.reply}</p>
                    {a.reply.length > 160 && (
                      <button type="button" className="link-btn" onClick={() => setOpen(open === a.answer_id ? 0 : a.answer_id)}>
                        {t(open === a.answer_id ? 'aist.less' : 'aist.more')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      <p className="hint">{tn('aist.footer', data.total)}</p>
    </div>
  );
}
