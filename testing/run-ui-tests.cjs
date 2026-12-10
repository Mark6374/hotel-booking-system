// =====================================================================
//  HOTEL BOOKING SYSTEM  -  AUTOMATED WEBSITE TESTS (UI-01 ... UI-48)
//  Version 2: React site + Django API + MySQL, with accounts and roles
//
//  Tester : 24B032036
//  What   : opens the website in a real Chrome browser and does the steps
//           from testing/test-cases.md like a user. Prints PASS/FAIL and
//           saves a screenshot of every test to testing/screenshots/.
//
//  Before running:
//     1) MySQL with the demo data, Django on :8000
//        (cd backend && python manage.py runserver)
//     2) the website: npm run dev   (http://localhost:5173)
//     3) once: npm install --no-save playwright && npx playwright install chromium
//  Run:  node testing/run-ui-tests.cjs
//        (other address: set BASE_URL, e.g. BASE_URL=http://localhost:5174/)
//
//  Before EVERY test the demo data is restored through the admin API
//  (POST /api/admin/reset-demo/), so every test starts from the same data.
//  Logged-in tests put the account's token into the browser, the same
//  thing the site does after "Log in" with "Keep me logged in".
// =====================================================================

const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const BASE_URL = (process.env.BASE_URL || 'http://localhost:5173/').replace(/\/?$/, '/');
const API = BASE_URL + 'api';
const SHOTS = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

// Demo passwords are not in the code: DEMO_*_PASSWORD from the environment,
// backend/.env or the root .env (the same values the seed commands used).
function readEnvFile(file) {
  try {
    return Object.fromEntries(fs.readFileSync(file, 'utf8').split('\n')
      .map((l) => l.replace(/\s+#.*$/, '').match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
      .filter(Boolean).map((m) => [m[1], m[2]]));
  } catch { return {}; }
}
const ROOT = path.join(__dirname, '..');
const ENV = { ...readEnvFile(path.join(ROOT, '.env')), ...readEnvFile(path.join(ROOT, 'backend', '.env')), ...process.env };
function demoPassword(role) {
  const name = 'DEMO_' + role.toUpperCase() + '_PASSWORD';
  if (!ENV[name]) { console.error(name + ' is not set: copy backend/.env.example to backend/.env'); process.exit(2); }
  return ENV[name];
}
const GUEST_PW = demoPassword('guest');
const ACCOUNTS = {
  admin: { email: 'admin@junipercourt.example', password: demoPassword('admin') },
  staff: { email: 'staff@junipercourt.example', password: demoPassword('staff') },
  amina: { email: 'saltanat@gmail.com', password: GUEST_PW },
  daniel: { email: 'daniel@example.com', password: GUEST_PW },
};
const TOKEN_KEY = 'juniper-court-token-v2';

// ---------- API helpers (only for setup, not for the checks) ----------

// Login and sign-up are limited to 20 requests per minute per address
// (AuthRateThrottle). pace() waits when the next request would pass 18.
const authTimes = [];
async function pace() {
  const now = Date.now();
  while (authTimes.length && now - authTimes[0] > 61000) authTimes.shift();
  if (authTimes.length >= 18) {
    const wait = 61000 - (now - authTimes[0]);
    await new Promise((res) => setTimeout(res, wait));
    return pace();
  }
  authTimes.push(Date.now());
}

const tokens = {};
async function tokenOf(who) {
  if (tokens[who]) return tokens[who];
  await pace();
  const r = await fetch(API + '/auth/login/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ACCOUNTS[who]),
  });
  if (!r.ok) throw new Error('cannot log in ' + who + ': HTTP ' + r.status);
  tokens[who] = (await r.json()).token;
  return tokens[who];
}

async function resetDemo() {
  const r = await fetch(API + '/admin/reset-demo/', {
    method: 'POST', headers: { Authorization: 'Bearer ' + (await tokenOf('admin')) },
  });
  if (!r.ok) throw new Error('reset-demo failed: HTTP ' + r.status);
}

// ---------- browser helpers ----------

async function openAs(browser, who) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });   // the tests read English texts
  if (who) {
    const t = await tokenOf(who);
    await context.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch (e) {} }, [TOKEN_KEY, t]);
  }
  const page = await context.newPage();
  return { context, page };
}

async function go(page, view) {
  // goto + reload: always load fresh data from the server (a change of the
  // #hash alone does not reload the page)
  await page.goto(BASE_URL + '#' + view);
  await page.reload();
  await page.waitForFunction(() => {
    const h = document.querySelector('main h1');
    return h && !/Loading/.test(h.textContent);
  });
}

// messages appear as pop-up notifications (toasts) since week 12
async function toastText(page, re) {
  await page.waitForFunction((src) => Array.from(document.querySelectorAll('.toast-text')).some((e) => new RegExp(src).test(e.textContent)), re.source);
  return clean((await page.$$eval('.toast-text', (els) => els.map((e) => e.textContent))).find((x) => re.test(x)));
}

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const heading = async (page) => clean(await page.locator('main h1').first().textContent());

function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function plusDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}

async function search(page, ci, co, guests) {
  if (ci) await page.fill('#ci', ci);
  if (co) await page.fill('#co', co);
  if (guests) await page.fill('#guests', String(guests));
  await page.click('text=Show available rooms');
}

async function freeRooms(page) {
  await go(page, 'book');
  const rows = await page.$$eval('.rt', (els) =>
    els.map((e) => e.querySelector('h3').textContent + ': ' + e.querySelector('.left').textContent));
  return rows.join(' | ');
}
const standardLeft = async (page) => (await freeRooms(page)).split(' | ')[0];

async function addRoom(page, type) { await page.click(`[aria-label="Add one ${type} room"]`); }

// Logged-in user: pick 1 Standard room and open the checkout form
async function toCheckout(page, dates) {
  await go(page, 'book');
  if (dates) await search(page, dates[0], dates[1], 2);
  await addRoom(page, 'Standard');
  await page.click('text=Continue to guest details');
  await page.waitForSelector('#card');
}

async function pay(page, card) {
  await page.fill('#card', card);
  await page.click('text=Confirm and pay');
  await page.waitForFunction(() => /Booking confirmed/.test(document.querySelector('main h1')?.textContent || '')
    || document.querySelector('.tx-fail') || document.querySelector('#err-card')?.textContent);
}

async function myBookingRefs(page) {
  await go(page, 'account');
  return page.$$eval('.booking-card .ref', (e) => e.map((x) => x.textContent));
}

async function register(page, f) {
  await go(page, 'register');
  await pace();
  await page.fill('#reg-first_name', f.first);
  await page.fill('#reg-last_name', f.last);
  await page.fill('#reg-email', f.email);
  await page.fill('#reg-phone', f.phone);
  await page.fill('#reg-password', f.password);
  await page.fill('#reg-password2', f.password);
  await page.check('#reg-terms');
  // wait for the server's answer, not a fixed time (password hashing can take ~0.5 s);
  // if the form refuses the data itself, no request is sent
  const sent = page.waitForRequest(r => r.url().includes('/api/auth/register/'), { timeout: 1500 }).catch(() => null);
  await page.locator('form').getByRole('button', { name: /create|sign up/i }).click();
  const req = await sent;
  if (req) await req.response().catch(() => null);
  await page.waitForTimeout(800);
}
// a new e-mail every run: "reset demo data" keeps accounts registered on the site
const NEW_USER = { first: 'Aru', last: 'Test', email: 'aru' + Date.now() + '@example.com', phone: '+7 701 123 4567', password: 'Hotel2026a' };

async function staffRow(page, ref) {
  return page.locator('table tbody tr', { hasText: ref });
}

// The default search is today + 6 .. today + 9 (src/App.jsx), the nights the demo bookings hold.
function isoDaysFromToday(n) {
  const d = new Date(); d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// ---------- the 26 test cases ----------
// fn(page, t) returns { actual, pass }. t.shot() saves the screenshot now,
// t.as(who) opens a second browser (who = null for a visitor without login).

const TESTS = [
  // ----- UC-01 / UC-02  Search and rooms (visitor, no login) -----
  ['UI-01', 'Booking page opens with the default search', null, async (page) => {
    await go(page, 'book');
    const v = [await page.inputValue('#ci'), await page.inputValue('#co'), await page.inputValue('#guests')];
    return { actual: `check-in ${v[0]}, check-out ${v[1]}, guests ${v[2]}`,
      pass: v[0] === isoDaysFromToday(6) && v[1] === isoDaysFromToday(9) && v[2] === '2' };
  }],

  ['UI-02', 'Free rooms are counted correctly', null, async (page) => {
    const t = await freeRooms(page);
    const plusOff = await page.isDisabled('[aria-label="Add one Deluxe room"]');
    return { actual: t + (plusOff ? ' (Deluxe + disabled)' : ' (Deluxe + ENABLED)'),
      pass: t === 'Standard: 2 of 3 left | Deluxe: Sold out for these dates | Suite: 1 of 1 left' && plusOff };
  }],

  ['UI-03', 'Check-out before check-in', null, async (page) => {
    await go(page, 'book'); await search(page, '2026-12-20', '2026-12-18');
    const e = clean(await page.textContent('.search .form-error'));
    return { actual: e, pass: e === 'Check-out must be after check-in.' };
  }],

  ['UI-04', 'Check-in in the past', null, async (page) => {
    await go(page, 'book'); await search(page, '2026-01-10', '2026-01-12');
    const e = clean(await page.textContent('.search .form-error'));
    return { actual: e, pass: e === 'Check-in cannot be in the past.' };
  }],

  ['UI-05', 'Too many guests', null, async (page) => {
    await go(page, 'book'); await search(page, null, null, 11);
    const e = clean(await page.textContent('.search .form-error'));
    return { actual: e, pass: e === 'Guests must be between 1 and 10.' };
  }],

  ['UI-06', 'Room details window', null, async (page, t) => {
    await go(page, 'book');
    await page.click('.rt:has-text("Suite") >> text=/See photos/');
    const d = clean(await page.textContent('[role=dialog]'));
    await t.shot();
    await page.locator('[role=dialog]').getByRole('button', { name: 'Close' }).last().click();
    const closed = (await page.locator('[role=dialog]').count()) === 0;
    return { actual: d.slice(0, 80) + (closed ? ' | closed' : ' | NOT closed'),
      pass: d.includes('Sleeps 4') && d.includes('$150') && closed };
  }],

  ['UI-07', 'Price is calculated', null, async (page) => {
    await go(page, 'book'); await addRoom(page, 'Standard');
    const total = clean(await page.textContent('.summary .sum-total'));
    const btn = page.locator('.summary .btn-primary');
    return { actual: `Total ${total}, button "${clean(await btn.textContent())}" ${(await btn.isDisabled()) ? 'disabled' : 'active'}`,
      pass: total === '$180' && !(await btn.isDisabled()) };
  }],

  ['UI-08', 'Rooms too small for the group', null, async (page) => {
    await go(page, 'book'); await search(page, null, null, 4); await addRoom(page, 'Standard');
    const note = clean(await page.textContent('.summary .note'));
    const disabled = await page.locator('.summary .btn-primary').isDisabled();
    return { actual: note.slice(0, 60) + '… | button ' + (disabled ? 'disabled' : 'ACTIVE'),
      pass: note.startsWith('These rooms sleep 2, but you are booking for 4') && disabled };
  }],

  // ----- UC-04  Account: sign up and log in -----
  ['UI-09', 'Sign up with valid data', null, async (page) => {
    await register(page, NEW_USER);
    const h = await heading(page);
    const nav = clean(await page.textContent('nav'));
    return { actual: `page "${h}", header: ${nav.includes('Log out') ? 'logged in' : 'NOT logged in'}`,
      pass: h === 'Aru Test' && nav.includes('Log out') };
  }],

  ['UI-10', 'Sign up with an email that already exists', null, async (page) => {
    await register(page, { ...NEW_USER, email: 'SALTANAT@GMAIL.COM' });
    const body = clean(await page.textContent('main'));
    const ok = body.includes('An account with this email already exists.');
    return { actual: ok ? '"An account with this email already exists."' : 'no error, page: ' + (await heading(page)), pass: ok };
  }],

  ['UI-11', 'Sign up with a password of only digits', null, async (page) => {
    await register(page, { ...NEW_USER, password: '12345678' });
    const e = clean(await page.textContent('#reg-password-error'));
    const stillHere = (await heading(page)) === 'Create an account';
    return { actual: e || 'no error', pass: e.length > 0 && stillHere };
  }],

  ['UI-12', 'Sign up with a phone without digits', null, async (page) => {
    await register(page, { ...NEW_USER, phone: '((((((' });
    const h = await heading(page);
    const e = h === 'Create an account' ? clean(await page.textContent('#reg-phone-error').catch(() => '')) : '';
    return { actual: h === 'Create an account' ? 'refused: ' + e : `account CREATED with phone "((((((" (page "${h}")`,
      pass: h === 'Create an account' && e.length > 0 };
  }],

  ['UI-13', 'Log in with a wrong password', null, async (page) => {
    await go(page, 'login');
    await page.fill('#login-email', 'saltanat@gmail.com');
    await page.fill('#login-password', 'wrongpass1');
    await page.locator('form.auth-form').getByRole('button', { name: 'Log in' }).click();
    await page.waitForSelector('.tx-fail');
    const e = clean(await page.textContent('.tx-fail'));
    // week 13: the message also tells how many tries are left
    return { actual: e, pass: e === 'Invalid email or password. 4 attempts left before the account is locked.' };
  }],

  ['UI-14', 'Log in and see my bookings', null, async (page) => {
    await go(page, 'login');
    await page.fill('#login-email', 'saltanat@gmail.com');
    await page.fill('#login-password', GUEST_PW);
    await page.locator('form.auth-form').getByRole('button', { name: 'Log in' }).click();
    await page.waitForFunction(() => /Saltanat/.test(document.querySelector('main h1')?.textContent || ''));
    const refs = (await page.$$eval('.booking-card .ref', (e) => e.map((x) => x.textContent))).sort().join(',');
    return { actual: `page "${await heading(page)}", bookings ${refs}`, pass: refs === 'HB-0001,HB-0003' };
  }],

  // ----- UC-03  Book rooms and pay -----
  ['UI-15', 'Booking needs an account (rooms are kept)', null, async (page, t) => {
    await go(page, 'book'); await addRoom(page, 'Standard');
    await page.click('text=Log in to continue');
    await page.waitForSelector('#login-email');
    const notice = clean(await page.textContent('main .note'));
    await t.shot();
    await page.fill('#login-email', 'saltanat@gmail.com');
    await page.fill('#login-password', GUEST_PW);
    await page.locator('form.auth-form').getByRole('button', { name: 'Log in' }).click();
    await page.waitForSelector('#card');
    const sum = clean(await page.textContent('.summary'));
    return { actual: `"${notice}" → after login: ${await heading(page)}, ${sum.includes('1 × Standard') ? '1 × Standard kept' : 'rooms LOST'}`,
      pass: notice.startsWith('Log in or create an account to finish your booking') && sum.includes('1 × Standard') };
  }],

  ['UI-16', 'Short card number', 'amina', async (page) => {
    await toCheckout(page); await pay(page, '4242 4242 4242 424');
    const e = clean(await page.textContent('#err-card'));
    return { actual: e, pass: e === 'Enter a 16-digit card number.' };
  }],

  ['UI-17', 'Successful booking (main process)', 'amina', async (page, t) => {
    await toCheckout(page); await pay(page, '4242 4242 4242 4242');
    const card = clean(await page.textContent('.confirm-card'));
    await t.shot();
    const after = await standardLeft(page);
    const ok = card.includes('HB-0006') && card.includes('102 (Standard)') && card.includes('$180') && card.includes('COMMIT');
    return { actual: `${card.slice(0, 70)}… | then ${after}`, pass: ok && after === 'Standard: 1 of 3 left' };
  }],

  ['UI-18', 'Card declined → rollback', 'amina', async (page, t) => {
    await toCheckout(page); await pay(page, '4242 4242 4242 0000');
    const box = clean(await page.textContent('.tx-fail'));
    await t.shot();
    const after = await standardLeft(page);
    const ok = box.includes('The bank declined this card.') && box.includes('ROLLBACK');
    return { actual: `"The bank declined this card.", ROLLBACK: ${ok ? 'yes' : 'NO'} | then ${after}`,
      pass: ok && after === 'Standard: 2 of 3 left' };
  }],

  ['UI-19', 'A booking is visible in another browser (real database)', 'amina', async (page, t) => {
    await toCheckout(page); await pay(page, '4242 4242 4242 4242');
    const other = await t.as(null);
    const seen = await standardLeft(other);
    await other.screenshot({ path: path.join(SHOTS, 'UI-19.png') }); t.shotTaken = true;
    return { actual: `second browser (no login): ${seen}`, pass: seen === 'Standard: 1 of 3 left' };
  }],

  // ----- UC-05 / UC-06  My bookings, cancel -----
  ['UI-20', 'Cancel my booking', 'amina', async (page, t) => {
    await go(page, 'account');
    await page.click('text=Cancel booking HB-0001');
    const status = await toastText(page, /cancelled/);
    await t.shot();
    const after = await standardLeft(page);
    return { actual: `${status} | then ${after}`,
      pass: status === 'Booking HB-0001 cancelled. The payment is refunded.' && after === 'Standard: 3 of 3 left' };
  }],

  ['UI-21', "A guest sees only her own bookings", 'daniel', async (page) => {
    const refs = (await myBookingRefs(page)).sort().join(',');
    return { actual: `Daniel sees ${refs || 'nothing'}`, pass: refs === 'HB-0002,HB-0005' };
  }],

  // ----- UC-07 / UC-08  Front desk (staff) -----
  ['UI-22', 'Front desk is closed to visitors and guests', 'amina', async (page, t) => {
    await go(page, 'staff');
    const asGuest = await heading(page);
    await t.shot();
    const visitor = await t.as(null);
    await go(visitor, 'staff');
    const note = clean(await visitor.textContent('main .note').catch(() => ''));
    return { actual: `guest: "${asGuest}"; visitor: "${note}"`,
      pass: asGuest === 'This page is not for your account' && note.startsWith('The front desk is for hotel staff') };
  }],

  ['UI-23', 'Staff sees which room is booked by whom', 'staff', async (page) => {
    await go(page, 'staff');
    const rooms = await page.$$eval('.room', (els) => els.map((e) =>
      e.querySelector('strong').textContent.replace('Room ', '') + ' ' + e.querySelector('small').textContent));
    const want = ['101 Booked by Saltanat Sultanakhmet (HB-0001)', '102 Free for these dates', '103 Free for these dates',
      '201 Booked by Daniel Brooks (HB-0002)', '202 Booked by Daniel Brooks (HB-0005)', '301 Free for these dates'];
    return { actual: rooms.join('; '), pass: JSON.stringify(rooms) === JSON.stringify(want) };
  }],

  ['UI-24', 'Staff closes a room for maintenance', 'staff', async (page, t) => {
    await go(page, 'staff');
    await page.click('.room:has-text("Room 103") >> text=Close for maintenance');
    await page.waitForSelector('.room:has-text("Room 103") >> text=Reopen room');
    const visitor = await t.as(null);
    const closed = await standardLeft(visitor);
    await page.click('.room:has-text("Room 103") >> text=Reopen room');
    await page.waitForSelector('.room:has-text("Room 103") >> text=Close for maintenance');
    const reopened = await standardLeft(visitor);
    return { actual: `guests see after closing: ${closed}; after reopening: ${reopened}`,
      pass: closed === 'Standard: 1 of 3 left' && reopened === 'Standard: 2 of 3 left' };
  }],

  ['UI-25', 'Staff checks a guest in and out', 'amina', async (page, t) => {
    const today = todayISO();
    await toCheckout(page, [today, plusDays(today, 1)]); await pay(page, '4242 4242 4242 4242');
    const staff = await t.as('staff');
    await go(staff, 'staff');
    const row = await staffRow(staff, 'HB-0006');
    await row.getByRole('button', { name: 'Check in' }).click();
    await toastText(staff, /checked in/);
    const s1 = clean(await row.locator('.badge').first().textContent());
    await row.getByRole('button', { name: 'Check out' }).click();
    await toastText(staff, /checked out/);
    const s2 = clean(await row.locator('.badge').first().textContent());
    await staff.screenshot({ path: path.join(SHOTS, 'UI-25.png') }); t.shotTaken = true;
    return { actual: `HB-0006 today: Confirmed → ${s1} → ${s2}`, pass: /Checked in/i.test(s1) && s2 === 'Completed' };
  }],

  // ----- Admin -----
  ['UI-26', 'Admin changes a room price', 'admin', async (page, t) => {
    await go(page, 'admin');
    await page.click('.admin-side >> text=Room prices');
    await page.fill('#price-1', '70');
    await page.locator('.price-row', { hasText: 'Standard' }).getByRole('button', { name: 'Save' }).click();
    const status = await toastText(page, /now costs/);
    await t.shot();
    const visitor = await t.as(null);
    await go(visitor, 'book');
    const price = clean(await visitor.textContent('.rt:has-text("Standard") .price'));
    const amina = await t.as('amina');
    await go(amina, 'account');
    const old = clean(await amina.locator('.booking-card', { hasText: 'HB-0001' }).textContent());
    return { actual: `${status} | guests see "${price.slice(0, 30)}" | HB-0001 total ${(old.match(/\$\d+/) || ['?'])[0]}`,
      pass: status.startsWith('Standard now costs $70') && price.includes('$70 per night') && old.includes('$180') };
  }],
  // ================= Week 12: login protection (5 wrong passwords -> 15 min lock) =================
];

const LOCK_MSG = 'Too many wrong passwords. This account is locked for 15 more minutes.';
const SALT = ACCOUNTS.amina;

// One try with the login form. Returns the message the page shows
// (the same text the server sent), or 'LOGGED IN'.
async function tryLogin(page, email, password) {
  if (!(await page.locator('#login-email').count())) await go(page, 'login');
  await pace();
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/auth/login/') && r.request().method() === 'POST'),
    page.locator('form.auth-form').getByRole('button', { name: 'Log in' }).click(),
  ]);
  if (resp.status() === 429) {
    // the 20-per-minute limit for the whole address (not our lock): wait and try again
    await new Promise((res) => setTimeout(res, 61000));
    authTimes.length = 0;
    return tryLogin(page, email, password);
  }
  if (resp.status() === 200) {
    await page.waitForFunction(() => !document.querySelector('#login-email'));
    return 'LOGGED IN';
  }
  const detail = (await resp.json()).detail || ('HTTP ' + resp.status());
  await page.waitForFunction((m) => (document.querySelector('.tx-fail')?.textContent || '').includes(m), detail);
  return clean(detail);
}
async function wrongTimes(page, n, email = SALT.email) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await tryLogin(page, email, 'wrong-pass1'));
  return out;
}
async function adminUsers(page) {
  await go(page, 'admin');
  await page.click('.admin-side >> text=Users and roles');
  await page.waitForSelector('table tbody tr');
}

TESTS.push(
  ['UI-27', '4 wrong passwords do not lock the account', null, async (page) => {
    const errs = await wrongTimes(page, 4);
    const right = await tryLogin(page, SALT.email, SALT.password);
    // week 13: every wrong password also says how many tries are left
    const want = [4, 3, 2, 1].map((n) => `Invalid email or password. ${n} attempt${n === 1 ? '' : 's'} left before the account is locked.`);
    return { actual: `4 wrong: "${errs[0].slice(0, 40)}…" (4, 3, 2, 1 left), then right password: ${right}`,
      pass: JSON.stringify(errs) === JSON.stringify(want) && right === 'LOGGED IN' };
  }],

  ['UI-28', '5th wrong password locks the account for 15 minutes', null, async (page, t) => {
    await wrongTimes(page, 4);
    // 5th try by hand, so the screenshot shows the real message on the page
    await pace();
    await page.fill('#login-email', SALT.email);
    await page.fill('#login-password', 'wrong-pass1');
    await page.locator('form.auth-form').getByRole('button', { name: 'Log in' }).click();
    await page.waitForSelector('.tx-fail');
    const fifth = clean(await page.textContent('.tx-fail'));
    await t.shot();
    return { actual: `5th try: "${fifth}"`, pass: fifth.startsWith(LOCK_MSG) };
  }],

  ['UI-29', 'Right password is refused while locked', null, async (page) => {
    const errs = await wrongTimes(page, 5);
    const right = await tryLogin(page, SALT.email, SALT.password);
    return { actual: `5 wrong: ${errs.map((e) => e.slice(0, 12)).join(' / ')}; right password: "${right.slice(0, 70)}…"`,
      pass: errs[4].startsWith(LOCK_MSG) && right.startsWith(LOCK_MSG) };
  }],

  ['UI-30', 'Lock is only for that account', null, async (page) => {
    await wrongTimes(page, 5);
    const other = await tryLogin(page, ACCOUNTS.daniel.email, ACCOUNTS.daniel.password);
    return { actual: `Saltanat locked, Daniel: ${other}`, pass: other === 'LOGGED IN' };
  }],

  ['UI-31', 'Unknown e-mail: the same answers as a real account', null, async (page) => {
    // week 13: counter and lock look the same, so nobody can tell which e-mails exist
    const fake = await wrongTimes(page, 5, 'nobody@example.com');
    const real = await wrongTimes(page, 5, ACCOUNTS.daniel.email);
    const same = JSON.stringify(fake) === JSON.stringify(real);
    return { actual: same ? 'unknown e-mail and Daniel got the same 5 answers (4…1 left, then locked)' : `DIFFERENT: ${fake[0]} / ${real[0]}`,
      pass: same && fake[4].startsWith(LOCK_MSG) };
  }],

  ['UI-32', 'E-mail in capital letters counts for the same account', null, async (page) => {
    await wrongTimes(page, 3, SALT.email);
    const errs = await wrongTimes(page, 2, SALT.email.toUpperCase());
    return { actual: `3 × lower case, 2 × UPPER CASE → "${errs[1].slice(0, 60)}…"`, pass: errs[1].startsWith(LOCK_MSG) };
  }],

  ['UI-33', 'Admin sees which account is locked', null, async (page, t) => {
    await wrongTimes(page, 5);
    const admin = await t.as('admin');
    await adminUsers(admin);
    const row = clean(await admin.locator('table tbody tr', { hasText: SALT.email }).textContent());
    await admin.screenshot({ path: path.join(SHOTS, 'UI-33.png') }); t.shotTaken = true;
    return { actual: row.includes('Locked 15 min') ? `${SALT.email}: "Locked 15 min" + "Unlock login" button` : row.slice(0, 120),
      pass: row.includes('Locked 15 min') && row.includes('Unlock login') };
  }],

  ['UI-34', 'Admin unlocks the account', null, async (page, t) => {
    await wrongTimes(page, 5);
    const admin = await t.as('admin');
    await adminUsers(admin);
    await admin.locator('table tbody tr', { hasText: SALT.email }).getByRole('button', { name: 'Unlock login' }).click();
    const msg = await toastText(admin, /unlocked/);
    await admin.waitForTimeout(300);
    const row = clean(await admin.locator('table tbody tr', { hasText: SALT.email }).textContent());
    return { actual: `"${msg}", badge ${row.includes('Locked') ? 'STILL THERE' : 'gone'}`,
      pass: msg === SALT.email + ' unlocked.' && !row.includes('Locked') };
  }],

  ['UI-35', 'After unlock the guest logs in at once', null, async (page, t) => {
    await wrongTimes(page, 5);
    const admin = await t.as('admin');
    await adminUsers(admin);
    await admin.locator('table tbody tr', { hasText: SALT.email }).getByRole('button', { name: 'Unlock login' }).click();
    await toastText(admin, /unlocked/);
    const right = await tryLogin(page, SALT.email, SALT.password);
    return { actual: `after unlock: ${right}`, pass: right === 'LOGGED IN' };
  }],

  ['UI-36', 'A guest cannot open the admin page to unlock', 'daniel', async (page) => {
    await go(page, 'admin');
    const h = await heading(page);
    return { actual: `guest opens Admin: "${h}"`, pass: h === 'This page is not for your account' };
  }],
);

// ================= Week 13: attempts counter + "someone tried to log in" notice =================

async function noticeAfterLogin(page, email, password) {
  const res = await tryLogin(page, email, password);
  if (res !== 'LOGGED IN') return { res, text: '' };
  const box = page.locator('.security-notice');
  const shown = await box.waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
  return { res, text: shown ? clean(await box.textContent()) : '' };
}

TESTS.push(
  ['UI-37', 'Wrong password shows how many tries are left', null, async (page, t) => {
    const e = (await wrongTimes(page, 3))[2];
    await t.shot();
    return { actual: `3rd wrong password: "${e}"`,
      pass: e === 'Invalid email or password. 2 attempts left before the account is locked.' };
  }],

  ['UI-38', 'Counter in Russian', null, async (page) => {
    await go(page, 'login');
    await page.evaluate(() => localStorage.setItem('juniper-court-lang', 'ru'));
    await go(page, 'login');
    await pace();
    await page.fill('#login-email', SALT.email);
    await page.fill('#login-password', 'wrong-pass1');
    await page.locator('form.auth-form button[type=submit]').click();
    await page.waitForSelector('.tx-fail');
    const e = clean(await page.textContent('.tx-fail'));
    return { actual: e, pass: e === 'Неверный email или пароль. До блокировки осталось 4 попытки.' };
  }],

  ['UI-39', 'Notice after login: someone typed wrong passwords', null, async (page, t) => {
    await wrongTimes(page, 2);
    const { res, text } = await noticeAfterLogin(page, SALT.email, SALT.password);
    await t.shot();
    return { actual: text ? text.slice(0, 120) + '…' : `no notice (${res})`,
      pass: text.startsWith('Someone tried to log in to your account') && text.includes('2 wrong passwords') };
  }],

  ['UI-40', '"Change password" opens the Password tab', null, async (page, t) => {
    await wrongTimes(page, 2);
    await noticeAfterLogin(page, SALT.email, SALT.password);
    await page.locator('.security-notice').getByRole('button', { name: 'Change password' }).click();
    await page.waitForSelector('#s-old');
    const selected = await page.getAttribute('#tab-security', 'aria-selected');
    await t.shot();
    return { actual: `page "${await heading(page)}", Password tab selected: ${selected}`, pass: selected === 'true' };
  }],

  ['UI-41', '"It was me" hides the notice; it does not come back', null, async (page) => {
    await wrongTimes(page, 2);
    await noticeAfterLogin(page, SALT.email, SALT.password);
    await page.locator('.security-notice').getByRole('button', { name: 'It was me' }).click();
    const gone = (await page.locator('.security-notice').count()) === 0;
    await page.locator('nav').getByRole('button', { name: /Log out/ }).click();
    const again = await noticeAfterLogin(page, SALT.email, SALT.password);
    return { actual: `after "It was me": ${gone ? 'hidden' : 'STILL SHOWN'}; next login: ${again.text ? 'notice AGAIN' : 'no notice'}`,
      pass: gone && !again.text };
  }],

  ['UI-42', 'Notice says the account was locked (after admin unlock)', null, async (page, t) => {
    await wrongTimes(page, 5);
    const admin = await t.as('admin');
    await adminUsers(admin);
    await admin.locator('table tbody tr', { hasText: SALT.email }).getByRole('button', { name: 'Unlock login' }).click();
    await toastText(admin, /unlocked/);
    const { text } = await noticeAfterLogin(page, SALT.email, SALT.password);
    await page.screenshot({ path: path.join(SHOTS, 'UI-42.png') }); t.shotTaken = true;
    return { actual: text ? text.slice(0, 140) + '…' : 'no notice',
      pass: text.includes('5 wrong passwords') && text.includes('locked for 15 minutes') };
  }],
);

// ---------- week 14: promo codes and discounts (UI-43 ... UI-48) ----------
// Standard room = $60 a night. Default search = 3 nights = $180.
// 7+ nights: 10 % off without a code. STUDENT10 = 10 %, AUTUMN25 has expired (db/16).

async function applyCode(page, code) {
  await page.fill('#promo', code);
  await page.locator('.promo-box').getByRole('button', { name: /Apply|Применить|Қолдану/ }).click();
  await page.waitForFunction(() => document.querySelector('#promo-applied') || document.querySelector('#err-promo')?.textContent);
  return clean(await page.textContent('.promo-box'));
}
const total = async (page) => clean(await page.textContent('.summary .sum-total'));
const discountBox = async (page) => clean(await page.locator('#sum-discount').textContent({ timeout: 3000 }).catch(() => ''));

// PDF receipt of a booking as plain text (pdftotext from poppler-utils)
async function receiptText(page, cardOrPage) {
  const [dl] = await Promise.all([page.waitForEvent('download'), cardOrPage.getByRole('button', { name: /Download receipt/ }).click()]);
  const file = path.join(require('os').tmpdir(), 'receipt-' + Date.now() + '.pdf');
  await dl.saveAs(file);
  return clean(require('child_process').execFileSync('pdftotext', ['-layout', file, '-']).toString());
}

TESTS.push(
  ['UI-43', '7+ nights: 10 % off without a code', 'amina', async (page, t) => {
    const ci = plusDays(todayISO(), 30);
    await toCheckout(page, [ci, plusDays(ci, 7)]);
    const box = await discountBox(page); const sum = await total(page);
    await t.shot();
    return { actual: `"${box}" → total ${sum}`, pass: box.includes('$420') && box.includes('Stay of 7+ nights') && box.includes('−$42') && sum === '$378' };
  }],

  ['UI-44', 'Promo code STUDENT10 lowers the price', 'amina', async (page, t) => {
    await toCheckout(page);
    const before = await total(page);
    const box = await applyCode(page, 'student10');
    const after = await total(page);
    await t.shot();
    return { actual: `before ${before} | "${box}" | after ${after}`, pass: before === '$180' && box.includes('STUDENT10 · −10%') && after === '$162' };
  }],

  ['UI-45', 'Wrong and expired codes show the reason, price stays', 'amina', async (page, t) => {
    await toCheckout(page);
    const wrong = clean(await (await applyCode(page, 'FREE100'), page.textContent('#err-promo')));
    const old = clean(await (await applyCode(page, 'AUTUMN25'), page.textContent('#err-promo')));
    const sum = await total(page);
    await t.shot();
    return { actual: `FREE100: "${wrong}" | AUTUMN25: "${old}" | total ${sum}`,
      pass: wrong === 'Promo code not found.' && old === 'This promo code has expired.' && sum === '$180' };
  }],

  ['UI-46', 'Pay with a code: confirmation, my bookings, PDF receipt', 'amina', async (page, t) => {
    await toCheckout(page);
    await applyCode(page, 'STUDENT10');
    await pay(page, '4242 4242 4242 4242');
    const card = clean(await page.textContent('.confirm-card'));
    await t.shot();
    const pdf = await receiptText(page, page.locator('.actions'));
    await go(page, 'account');
    const mine = clean(await page.locator('.booking-card', { hasText: 'HB-0006' }).textContent());
    return { actual: `confirm: ${card.match(/Total paid.{0,60}/)?.[0]} | account: ${mine.match(/Total.{0,40}/)?.[0]} | PDF: ${pdf.match(/Price without discount.{0,140}/)?.[0]}`,
      pass: card.includes('$162') && card.includes('Discount −$18 · STUDENT10') && card.includes('Apply the discount')
        && mine.includes('$162') && /Price without discount\s+\$180/.test(pdf) && /STUDENT10 10%\s+−\$18/.test(pdf) && /Total paid\s+\$162/.test(pdf) };
  }],

  ['UI-47', 'Promo code in Russian', 'amina', async (page, t) => {
    await toCheckout(page);
    await page.locator('.lang-switch button[lang=ru]').click();
    const wrong = clean(await (await applyCode(page, 'FREE100'), page.textContent('#err-promo')));
    const box = await applyCode(page, 'STUDENT10');
    const disc = await discountBox(page);
    await t.shot();
    await page.evaluate(() => localStorage.setItem('juniper-court-lang', 'en'));
    return { actual: `"${wrong}" | "${disc}"`,
      pass: wrong === 'Промокод не найден.' && box.includes('Убрать') && disc.includes('Цена без скидки') && disc.includes('Промокод STUDENT10') };
  }],

  ['UI-48', 'Admin creates a code, a guest uses it, then it is used up', 'admin', async (page, t) => {
    const code = 'UI' + String(Date.now()).slice(-6);
    await go(page, 'admin');
    await page.click('.admin-side >> text=Promo codes');
    await page.fill('#pc-code', code);
    await page.fill('#pc-percent', '15');
    await page.fill('#pc-max', '1');
    await page.getByRole('button', { name: 'Create code' }).click();
    const made = await toastText(page, /created/);
    const amina = await t.as('amina');
    await toCheckout(amina);
    const box = await applyCode(amina, code.toLowerCase());
    await pay(amina, '4242 4242 4242 4242');
    const paid = clean(await amina.textContent('.confirm-card'));
    const daniel = await t.as('daniel');
    await toCheckout(daniel, [plusDays(todayISO(), 40), plusDays(todayISO(), 43)]);
    const danielErr = clean(await (await applyCode(daniel, code), daniel.textContent('#err-promo')));
    await go(page, 'admin');
    await page.click('.admin-side >> text=Promo codes');
    const row = clean(await page.locator('table tbody tr', { hasText: code }).textContent());
    await t.shot();
    return { actual: `${made} | guest: ${box.slice(0, 30)}, paid ${paid.match(/\$\d+/)?.[0]} | Daniel: "${danielErr}" | admin row: ${row}`,
      pass: made.includes(code) && box.includes('−15%') && paid.includes('$153') && danielErr === 'This promo code has been used up.' && row.includes('1 / 1') && row.includes('Used up') };
  }],
);

// ---------- runner ----------

(async () => {
  // PW_CHANNEL=chrome uses the Chrome already installed instead of Playwright's own Chromium
  const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const results = [];
  // ONLY=UI-27,UI-29 node testing/run-ui-tests.cjs  -> run only these tests
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  for (const [id, title, who, fn] of TESTS) {
    if (only.length && !only.includes(id)) continue;
    let r;
    const extra = [];
    let main = null;
    try {
      await resetDemo();
      main = await openAs(browser, who);
      const page = main.page;
      const t = {
        shotTaken: false,
        async shot() { await page.screenshot({ path: path.join(SHOTS, `${id}.png`) }); this.shotTaken = true; },
        async as(other) { const o = await openAs(browser, other); extra.push(o.context); return o.page; },
      };
      r = await fn(page, t);
      if (!t.shotTaken) await page.screenshot({ path: path.join(SHOTS, `${id}.png`) });
    } catch (err) {
      r = { actual: 'ERROR: ' + err.message.split('\n')[0], pass: false };
      if (main) await main.page.screenshot({ path: path.join(SHOTS, `${id}.png`) }).catch(() => {});
    }
    for (const c of extra) await c.close();
    if (main) await main.context.close();
    results.push({ id, title, status: r.pass ? 'PASS' : 'FAIL', actual: r.actual });
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${id}  ${title}\n      actual: ${r.actual}`);
  }
  await browser.close();
  await resetDemo().catch(() => {});

  const pass = results.filter((r) => r.status === 'PASS').length;
  console.log(`\nTOTAL ${results.length}   PASS ${pass}   FAIL ${results.length - pass}`);
  fs.writeFileSync(path.join(__dirname, 'ui-test-results.json'), JSON.stringify(results, null, 2));
})();
