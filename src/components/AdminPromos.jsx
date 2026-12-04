/* Admin -> Promo codes (week 14, tester 24B032036). Create a code, see how often it was used, switch it off. */
import { useEffect, useState } from 'react';
import { t } from '../i18n/index.js';
import { fmtDate, todayISO } from '../db.js';
import { loadPromos, createPromo, setPromoActive } from '../promo.js';
import { toast } from '../toast.js';

const STATE = { active: 'promo.st.active', off: 'promo.st.off', expired: 'promo.st.expired', usedUp: 'promo.st.usedUp' };
const EMPTY = { code: '', percent: '10', valid_until: '', max_uses: '' };

function stateOf(p) {
  if (!p.is_active) return 'off';
  if (p.expired) return 'expired';
  if (p.max_uses != null && p.uses >= p.max_uses) return 'usedUp';
  return 'active';
}

export default function AdminPromos() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function reload() {
    try { setRows(await loadPromos()); } catch (e) { setError(e.message); }
  }
  useEffect(() => { reload(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'code' ? e.target.value.toUpperCase() : e.target.value });

  async function create(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const p = await createPromo({ code: form.code, percent: form.percent, valid_until: form.valid_until || null, max_uses: form.max_uses || null });
      setForm(EMPTY);
      toast(t('promo.created', { code: p.code, pct: p.percent }));
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(p) {
    setError('');
    try {
      await setPromoActive(p.promo_id, !p.is_active);
      toast(t(p.is_active ? 'promo.switchedOff' : 'promo.switchedOn', { code: p.code }));
      await reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <p className="lead">{t('promo.adminLead')}</p>

      <form className="panel promo-form" onSubmit={create} noValidate>
        <h3>{t('promo.new')}</h3>
        <div className="promo-form-grid">
          <div className="field">
            <label htmlFor="pc-code">{t('promo.f.code')}</label>
            <input type="text" id="pc-code" maxLength={20} placeholder="SPRING15" value={form.code} onChange={set('code')} />
          </div>
          <div className="field">
            <label htmlFor="pc-percent">{t('promo.f.percent')}</label>
            <input type="number" id="pc-percent" min={1} max={50} value={form.percent} onChange={set('percent')} />
          </div>
          <div className="field">
            <label htmlFor="pc-until">{t('promo.f.until')} <span className="muted">{t('common.optional')}</span></label>
            <input type="date" id="pc-until" min={todayISO()} value={form.valid_until} onChange={set('valid_until')} />
          </div>
          <div className="field">
            <label htmlFor="pc-max">{t('promo.f.max')} <span className="muted">{t('common.optional')}</span></label>
            <input type="number" id="pc-max" min={1} value={form.max_uses} onChange={set('max_uses')} />
          </div>
        </div>
        <p className="field-error" role="alert">{error}</p>
        <button type="submit" className="btn btn-primary" disabled={busy}>{t('promo.create')}</button>
      </form>

      <div className="tbl-wrap">
        <table className="promo-table">
          <thead>
            <tr><th>{t('promo.f.code')}</th><th>{t('promo.f.percent')}</th><th>{t('promo.f.until')}</th><th>{t('promo.uses')}</th><th>{t('th.status')}</th><th>{t('th.actions')}</th></tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const st = stateOf(p);
              return (
                <tr key={p.promo_id}>
                  <td><code>{p.code}</code></td>
                  <td>−{p.percent}%</td>
                  <td>{p.valid_until ? fmtDate(p.valid_until) : t('promo.noEnd')}</td>
                  <td>{p.uses}{p.max_uses != null ? ' / ' + p.max_uses : ''}</td>
                  <td><span className={'promo-state promo-' + st}>{t(STATE[st])}</span></td>
                  <td>
                    <button type="button" className={'btn btn-sm ' + (p.is_active ? 'btn-ghost' : 'btn-primary')} onClick={() => toggle(p)}>
                      {t(p.is_active ? 'promo.switchOff' : 'promo.switchOn')}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
