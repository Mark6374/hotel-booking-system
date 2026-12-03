/* Numbers for the staff "Statistics" tab, worked out from the tables already loaded
   in db.js (staff and admins get every booking and payment from the API).

   Period = the last `days` days, today included.
   - Revenue: payments with status Paid, by payment date.
   - Refunded: payments with status Refunded, by the date they were made.
   - New bookings: bookings made (booking_date) in the period, whatever happened to them since.
   - Occupancy: rooms held by an active booking (Confirmed or CheckedIn) on each night
     from today on, out of the rooms that are not closed for maintenance. */

import { addDays, blockedRoomIds, nights, todayISO, typeOf, typeName } from './db.js';

export const PERIODS = [7, 30, 90];
export const OCCUPANCY_DAYS = 14;
const BOOKING_STATUSES = ['Confirmed', 'CheckedIn', 'Completed', 'Cancelled'];
const METHODS = ['Card', 'Cash', 'Transfer'];

const dayOf = (stamp) => (stamp ? String(stamp).slice(0, 10) : '');

function dayRange(from, count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(addDays(from, i));
  return out;
}

export function computeStats(db, days, today = todayISO()) {
  const from = addDays(today, -(days - 1));
  const inPeriod = (iso) => iso >= from && iso <= today;

  const payments = db.payment.filter((p) => inPeriod(dayOf(p.payment_date)));
  const paid = payments.filter((p) => p.payment_status === 'Paid');
  const revenue = paid.reduce((s, p) => s + p.amount, 0);
  const refunded = payments.filter((p) => p.payment_status === 'Refunded').reduce((s, p) => s + p.amount, 0);

  // Revenue per day
  const perDay = {};
  paid.forEach((p) => { const d = dayOf(p.payment_date); perDay[d] = (perDay[d] || 0) + p.amount; });
  const revenueByDay = dayRange(from, days).map((d) => ({ key: d, value: perDay[d] || 0 }));

  // Revenue per payment method
  const perMethod = {};
  paid.forEach((p) => { perMethod[p.payment_method] = (perMethod[p.payment_method] || 0) + p.amount; });
  const byMethod = METHODS.concat(Object.keys(perMethod).filter((m) => METHODS.indexOf(m) === -1))
    .map((m) => ({ key: m, value: perMethod[m] || 0 }));

  // Revenue per room type: the room lines of bookings paid in the period
  const paidBookings = {};
  paid.forEach((p) => { paidBookings[p.booking_id] = true; });
  const perType = {};
  db.room_type.forEach((rt) => { perType[rt.room_type_id] = 0; });
  db.booking.filter((b) => paidBookings[b.booking_id]).forEach((b) => {
    const n = nights(b.check_in, b.check_out);
    db.booking_room.filter((l) => l.booking_id === b.booking_id).forEach((l) => {
      const room = db.room.find((r) => r.room_id === l.room_id);
      const type = room && typeOf(db, room);
      if (type) perType[type.room_type_id] = (perType[type.room_type_id] || 0) + l.price_per_night * n;
    });
  });
  const byRoomType = db.room_type
    .map((rt) => ({ key: typeName(rt), value: perType[rt.room_type_id] || 0 }))
    .sort((a, b) => b.value - a.value);

  // Bookings made in the period
  const made = db.booking.filter((b) => inPeriod(dayOf(b.booking_date)));
  const perStatus = {};
  made.forEach((b) => { perStatus[b.status] = (perStatus[b.status] || 0) + 1; });
  const byStatus = BOOKING_STATUSES.concat(Object.keys(perStatus).filter((s) => BOOKING_STATUSES.indexOf(s) === -1))
    .map((s) => ({ key: s, value: perStatus[s] || 0 }));
  const cancelled = perStatus.Cancelled || 0;
  const stayed = made.filter((b) => b.status !== 'Cancelled');
  const avgNights = stayed.length ? stayed.reduce((s, b) => s + nights(b.check_in, b.check_out), 0) / stayed.length : 0;

  // Occupancy from today on
  const sellable = db.room.filter((r) => r.status !== 'Maintenance').length;
  const occupancy = dayRange(today, OCCUPANCY_DAYS).map((d) => {
    const held = Object.keys(blockedRoomIds(db, d, addDays(d, 1))).length;
    return { key: d, value: sellable ? Math.min(100, Math.round((100 * held) / sellable)) : 0, held };
  });

  return {
    from,
    today,
    revenue,
    refunded,
    paidCount: paid.length,
    avgCheck: paid.length ? revenue / paid.length : 0,
    newBookings: made.length,
    cancelRate: made.length ? Math.round((100 * cancelled) / made.length) : 0,
    avgNights,
    sellable,
    occupancyTonight: occupancy[0],
    revenueByDay,
    occupancy,
    byRoomType,
    byMethod,
    byStatus
  };
}
