/* Promo codes and discounts (week 14, tester 24B032036). Server: backend/booking/promo.py.
   The site only shows a preview; the server counts the real price again when the booking is saved. */

import { api } from './api.js';

export const LONG_STAY_NIGHTS = 7;
export const LONG_STAY_PERCENT = 10;
export const MAX_PERCENT = 50;

/* Same formula as count() in promo.py: 7+ nights = 10 %, plus the code's percent, at most 50 %. */
export function discountFor(nights, listTotal, promoPercent = 0) {
  const longPct = nights >= LONG_STAY_NIGHTS ? LONG_STAY_PERCENT : 0;
  const pct = Math.min(MAX_PERCENT, longPct + (promoPercent || 0));
  const amount = Math.round(listTotal * pct) / 100;
  return { longPct, promoPct: promoPercent || 0, pct, capped: longPct + (promoPercent || 0) > MAX_PERCENT, amount, total: listTotal - amount };
}

/* { code, percent } or throws ApiError with the reason ("Promo code not found." ...) */
export function checkPromo(code) {
  return api('/promo/check/', { method: 'POST', body: { code } });
}

/* ---------- admin ---------- */
export function loadPromos() { return api('/admin/promo-codes/'); }
export function createPromo(body) { return api('/admin/promo-codes/', { method: 'POST', body }); }
export function setPromoActive(id, active) {
  return api('/admin/promo-codes/' + id + '/', { method: 'PATCH', body: { is_active: active } });
}
