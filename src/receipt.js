/* Payment receipt as a PDF, made in the browser with pdfmake.
   pdfmake and its Roboto font (which has Cyrillic and Kazakh letters) are about 2 MB,
   so they are loaded only when someone presses "Download receipt". The receipt is
   written in the language the site is shown in. */

import { getDb, nights, fmtDate, money, ref, typeOf, typeName, discountOf } from './db.js';
import { t, tn, has } from './i18n/index.js';

let pdfMakePromise = null;

function loadPdfMake() {
  if (!pdfMakePromise) {
    pdfMakePromise = Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])
      .then(([lib, fonts]) => {
        const pdfMake = lib.default || lib;
        const f = fonts.default || fonts;
        pdfMake.vfs = f.pdfMake ? f.pdfMake.vfs : f; // older builds wrap the files in { pdfMake: { vfs } }
        return pdfMake;
      })
      .catch((e) => { pdfMakePromise = null; throw e; });
  }
  return pdfMakePromise;
}

const label = (prefix, value) => (has(prefix + value) ? t(prefix + value) : value);

/* Everything the receipt shows, taken from the loaded tables. null when the booking has no payment. */
export function receiptData(bookingId) {
  const db = getDb();
  const b = db.booking.find((x) => x.booking_id === bookingId);
  if (!b) return null;
  const pays = db.payment.filter((p) => p.booking_id === bookingId);
  const pay = pays.length ? pays[pays.length - 1] : null;
  if (!pay) return null;
  const g = db.guest.find((x) => x.guest_id === b.guest_id) || {};
  const n = nights(b.check_in, b.check_out);
  const lines = db.booking_room
    .filter((l) => l.booking_id === bookingId)
    .map((l) => {
      const room = db.room.find((r) => r.room_id === l.room_id);
      return {
        room: room ? room.room_number : '?',
        type: typeName(room ? typeOf(db, room) : null),
        guests: l.guests_count,
        price: l.price_per_night,
        sum: l.price_per_night * n
      };
    });
  return { booking: b, guest: g, pay, nights: n, lines, discount: discountOf(bookingId) };  // discount: week 14
}

/* week 14: "7+ nights 10 % + promo code STUDENT10 10 %" */
function discountText(d) {
  const parts = [];
  if (d.long_stay_percent) parts.push(t('promo.longStay', { n: 7 }) + ' ' + d.long_stay_percent + '%');
  if (d.code) parts.push(t('promo.code', { code: d.code }) + ' ' + d.promo_percent + '%');
  return t('promo.discount') + ': ' + parts.join(' + ');
}

const C = { ink: '#172033', muted: '#566079', line: '#d3d9e6', accent: '#2438d4', paid: '#17734a', refunded: '#7a5200' };

function docDefinition(r) {
  const { booking: b, guest: g, pay } = r;
  const refunded = pay.payment_status === 'Refunded';
  const kv = (k, v) => [{ text: k, color: C.muted }, { text: v, bold: true }];

  return {
    pageSize: 'A4',
    pageMargins: [48, 48, 48, 56],
    info: { title: t('receipt.title') + ' ' + ref(b.booking_id), author: t('hotel.name') },
    defaultStyle: { font: 'Roboto', fontSize: 10, color: C.ink, lineHeight: 1.25 },
    footer: (page, pages) => ({
      columns: [
        { text: t('receipt.auto'), color: C.muted, fontSize: 8 },
        { text: page + ' / ' + pages, alignment: 'right', color: C.muted, fontSize: 8 }
      ],
      margin: [48, 16, 48, 0]
    }),
    content: [
      {
        columns: [
          [
            { text: t('hotel.name'), fontSize: 16, bold: true, color: C.accent },
            { text: t('hotel.address'), color: C.muted, margin: [0, 2, 0, 0] }
          ],
          [
            { text: t('receipt.title'), fontSize: 16, bold: true, alignment: 'right' },
            { text: t('receipt.no') + ' R-' + String(pay.payment_id).padStart(6, '0'), alignment: 'right', color: C.muted, margin: [0, 2, 0, 0] }
          ]
        ]
      },
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 499, y2: 0, lineWidth: 1, lineColor: C.line }], margin: [0, 14, 0, 14] },

      {
        columns: [
          {
            width: '*',
            table: {
              widths: ['auto', '*'],
              body: [
                kv(t('receipt.booking'), ref(b.booking_id)),
                kv(t('receipt.guest'), [g.first_name, g.last_name].filter(Boolean).join(' ')),
                kv(t('receipt.email'), g.email || ''),
                kv(t('receipt.stay'), t('bk.range', { from: fmtDate(b.check_in), to: fmtDate(b.check_out) }) + ' · ' + tn('n.nights', r.nights))
              ]
            },
            layout: 'noBorders'
          },
          {
            width: 'auto',
            table: {
              widths: ['auto', 'auto'],
              body: [
                kv(t('receipt.paidOn'), fmtDate(pay.payment_date.slice(0, 10)) + ' ' + pay.payment_date.slice(11, 16)),
                kv(t('receipt.method'), label('method.', pay.payment_method)),
                [{ text: t('receipt.status'), color: C.muted },
                  { text: label('status.', pay.payment_status), bold: true, color: refunded ? C.refunded : C.paid }]
              ]
            },
            layout: 'noBorders'
          }
        ],
        columnGap: 24
      },

      {
        margin: [0, 22, 0, 0],
        table: {
          headerRows: 1,
          widths: ['auto', '*', 'auto', 'auto', 'auto', 'auto'],
          body: [
            [t('receipt.room'), t('receipt.type'), t('receipt.guests'), t('receipt.price'), t('receipt.nights'), t('receipt.sum')]
              .map((h, i) => ({ text: h, bold: true, color: C.muted, alignment: i >= 2 ? 'right' : 'left' })),
            ...r.lines.map((l) => [
              l.room,
              l.type,
              { text: String(l.guests), alignment: 'right' },
              { text: money(l.price), alignment: 'right' },
              { text: String(r.nights), alignment: 'right' },
              { text: money(l.sum), alignment: 'right' }
            ])
          ]
        },
        layout: {
          hLineWidth: (i, node) => (i === 1 || i === node.table.body.length ? 1 : i === 0 ? 0 : 0.5),
          vLineWidth: () => 0,
          hLineColor: () => C.line,
          paddingTop: () => 6,
          paddingBottom: () => 6
        }
      },

      {
        margin: [0, 12, 0, 0],
        columns: [
          { width: '*', text: '' },
          {
            width: 'auto',
            table: {
              body: [
                ...(r.discount ? [
                  [{ text: t('promo.before'), color: C.muted, margin: [0, 0, 16, 0] },
                    { text: money(r.discount.list_total), alignment: 'right', color: C.muted }],
                  [{ text: discountText(r.discount), color: C.paid, margin: [0, 0, 16, 4] },
                    { text: '−' + money(r.discount.discount_amount), alignment: 'right', color: C.paid, bold: true }]
                ] : []),
                [
                  { text: refunded ? t('receipt.totalRefunded') : t('receipt.total'), fontSize: 12, bold: true, margin: [0, 0, 16, 0] },
                  { text: money(pay.amount), fontSize: 12, bold: true, alignment: 'right' }
                ]
              ]
            },
            layout: 'noBorders'
          }
        ]
      },

      refunded ? { text: t('receipt.refundNote'), color: C.refunded, margin: [0, 16, 0, 0] } : '',
      { text: t('receipt.thanks'), margin: [0, 28, 0, 0] }
    ]
  };
}

/* Builds the PDF for this booking and starts the download. Throws if it cannot. */
export async function downloadReceipt(bookingId) {
  const data = receiptData(bookingId);
  if (!data) throw new Error(t('receipt.noPayment'));
  const pdfMake = await loadPdfMake();
  pdfMake.createPdf(docDefinition(data)).download('receipt-' + ref(bookingId) + '.pdf');
}
