# Hotel Booking System — Test Report, Week 14

**Tester:** 24B032036 (Tester / Backend)
**Date:** 4 Dec 2026
**Promised for this week:** *promo codes and discounts: promo code field at checkout, 10 % off from 7 nights, promo codes in the admin (end date, limit), discount in the receipt + 10 tests*
**Tested version:** final team project (`hotel-booking-system-main-3`, 4 Dec 2026) + this week's changes

## 1. Result

| | Tests | PASS |
|---|---|---|
| **New: backend** (`backend/booking/test_promo.py`) | 14 | **14** |
| **New: website** (UI-43 … UI-48) | 6 | **6** |
| **New: database** (DB-28 … DB-32) | 5 | **5** |
| All backend tests of the project | 222 | 222 |
| All website tests (`run-ui-tests.cjs`) | 48 | 48 |
| All database tests (`database-tests.sql`) | 32 | 32 |
| API checks (`api-checks.sh`) | 5 | 5 |

Promised 10 tests, done 25. Evidence: `evidence/week14/` · screenshots of every website test: `screenshots/UI-01…UI-48.png`.

## 2. What was added

### 2.1 Rules (the server counts the price, the site only shows it)

| Rule | Example (Standard room, $60 a night) |
|---|---|
| 7 nights or more → **10 % off without a code** | 7 nights: $420 → **$378** |
| promo code → its own percent | STUDENT10, 3 nights: $180 → **$162** |
| both discounts add up | 7 nights + WINTER20: 10 + 20 = 30 % → **$294** |
| **never more than 50 %** | 7 nights + VIP45: 10 + 45 = 55 → 50 % → **$210** |
| a code can have an end date, a limit of uses, can be switched off | AUTUMN25 expired, ONCE15 only 1 time, OLD30 off |
| **one guest uses a code only once**; a cancelled booking gives the use back | |
| small letters and spaces are fine | `student 10` = `STUDENT10` |
| guessing codes is limited | 10 checks a minute, then 429 |

Demo codes: `STUDENT10` (10 %), `WINTER20` (20 %, until 28 Feb 2027), `VIP45` (45 %, 5 uses), `ONCE15` (15 %, 1 use), `AUTUMN25` (expired), `OLD30` (switched off).

### 2.2 On the website
- **Checkout:** field "Promo code" + "Apply". The summary shows the price without discount (crossed out), each discount line and the new total. A wrong code shows the reason: *Promo code not found / has expired / has been used up / You have already used this promo code*. Under the total: hint "Stay 7 nights or more and get 10 % off".
- **Booking confirmed** and **My bookings:** total after discount + "Discount −$18 · STUDENT10".
- **PDF receipt** (teammate's receipt): new lines "Price without discount $180", "Discount: Promo code STUDENT10 10 % −$18", then "Total paid $162".
- **Admin → Promo codes:** create a code (code, %, valid until, max uses), table with how many times each code was used and its status (Active / Expired / Used up / Switched off), button Switch off / Switch on.
- **Admin → Database:** new table `booking_discount` is shown.
- English, Russian and Kazakh.

### 2.3 In the database (`backend/db/16_promo_codes.sql`)
- `promo_code`: code (UNIQUE, only A-Z and 0-9), percent (CHECK 1–50), valid_until, max_uses, is_active.
- `booking_discount`: one row per booking with a discount: price before, 7+ nights %, promo code, money taken off. CHECK: the discount is never more than half of the price.
- The booking and the discount are saved in **one transaction** with the payment: if the code is wrong, nothing is saved (ROLLBACK), like a declined card. The code row is locked, so two guests cannot take the last use at the same moment.

## 3. Changed and new files

Nothing of the other team members was removed; everything is added on top.

| File | |
|---|---|
| `backend/db/16_promo_codes.sql` | **new**: 2 tables + 6 demo codes; safe to run many times |
| `backend/booking/promo.py` | **new**: rules, checks, API for the site and the admin |
| `backend/booking/test_promo.py` | **new**: 14 tests |
| `backend/booking/frontend_api.py` | booking: new step "Apply the discount"; payment = price after discount; "Reset demo data" restores the demo codes |
| `backend/booking/frontend_urls.py` | 4 new addresses (`promo/check/`, `booking-discounts/`, `admin/promo-codes/…`) |
| `backend/booking/models.py` | registers the 2 new models |
| `backend/booking/management/commands/seed_demo.py` | also empties `booking_discount` when demo data is reset |
| `backend/FRONTEND_API.md` | new section "Promo codes and discounts" |
| `src/promo.js`, `src/components/AdminPromos.jsx` | **new**: discount formula, admin tab |
| `src/pages/CheckoutPage.jsx` | promo field, discount lines in the summary |
| `src/db.js` | loads discounts; booking total = price after discount |
| `src/receipt.js` | discount lines in the PDF |
| `src/pages/ConfirmPage.jsx`, `AccountPage.jsx`, `AdminPage.jsx` | discount shown; "Promo codes" in the admin menu |
| `src/i18n/en.js`, `ru.js`, `kk.js`, `index.js`, `src/styles.css`, `scripts/check-i18n.mjs` | texts in 3 languages (check: 0 problems), styles |
| `testing/run-ui-tests.cjs`, `testing/database-tests.sql` | UI-43…UI-48, DB-28…DB-32 |
| `AI_USAGE.md` | my row in the AI table |

## 4. How to run

```bash
mysql -u root -p < backend/db/16_promo_codes.sql        # once
cd backend
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking.test_promo -v 2   # 14 new tests
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking                   # all 222
# website running (npm run dev + runserver):
ONLY=UI-43,UI-44,UI-45,UI-46,UI-47,UI-48 node testing/run-ui-tests.cjs
mysql -u root -p hotel_booking < testing/database-tests.sql                                           # 32 DB tests
```

## 5. Found during the check

| # | Finding | Status |
|---|---|---|
| 1 | First version of `16_promo_codes.sql` did not run on MySQL: a CHECK used a column that also had `ON UPDATE CASCADE` in its foreign key (MySQL error 3823). Found by the database tests (DB-30 failed). | **Fixed**: the foreign key to `promo_code` is now RESTRICT (a used code cannot be deleted) |
| 2 | The CHECK "discount ≤ half of the price" would refuse an exact 50 % discount when the half has 3 decimals (e.g. $180.05 → $90.03 after rounding) | **Fixed**: compares with `ROUND(list_total / 2, 2)` |
| 3 | If the team has not run `16_promo_codes.sql` yet, bookings must still work | Checked: without the tables there is no discount and bookings work as before; a promo code answers "Promo code not found." |

Done with AI help (Claude): code and tests were generated by AI; I set the rules and checked every result above with real test runs.
