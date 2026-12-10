# Django Admin Panel (Hotel Staff)

The admin panel is for hotel employees. It lives at `http://127.0.0.1:8000/admin/` (the path is set by `DJANGO_ADMIN_URL`). It uses its own Django users, separate from the website's guest accounts (the `guest` table).

## Setup

```bash
pip install -r requirements.txt
mysql -u root -p < db/02_normalized_schema.sql      # then run 04, 05, 06 ... 15, in that order
python manage.py migrate                            # creates admin users, sessions, audit log tables
python manage.py createsuperuser
python manage.py setup_admin_groups                 # creates Front desk, Review moderators, Managers (safe to re-run)
python manage.py seed_demo && python manage.py seed_roles    # optional demo data
```

> **Note:** `02_normalized_schema.sql` drops the database, so you must run `migrate` and `createsuperuser` again after it.

To grant permissions, go to **Admin → Users**, tick *Staff status*, and assign a group.

## Features

- **Dashboard:** today's arrivals and departures, bookings in house, tonight's occupancy, rooms in maintenance, paid and refunded money over the last 30 days, review average and counts, upcoming arrivals, and latest reviews.
- **Bookings (read-only):** filters, search by guest, room, or ID, plus totals and payment state. Available actions are *Check in*, *Check out*, and *Cancel and refund*. They follow the same rules as the API and are written to the audit log.
- **Payments:** view only.
- **Rooms:** filters and a rating per room. Actions: *Close for maintenance* (warns about active bookings) and *Reopen*.
- **Room types:** edit prices. Changes apply to new bookings only.
- **Room reviews (moderation):** read and filter by status, stars, room, or type, then *Hide* or *Publish*. Guests' words are never edited. Review pages also show attached photos.
- **Guests:** name, phone, and role. Password hashes are never shown.
- **Guest roles:** staff, admin, and blocked accounts on the website.
- **Nearby places:** cafes, transport, and sights near the hotel. The AI assistant recommends only these.
- **Assistant answers (read-only):** what guests asked the AI assistant, its topic, and 👍/👎 feedback. Names and IP addresses are not stored.
- **Log entries (superuser only):** who changed what, and when.

Records with history cannot be deleted from the admin.

## Permission Groups

| Group | Permissions |
|---|---|
| Front desk | View bookings and payments; check in, check out, and cancel; open and close rooms; add and edit guests; edit nearby places |
| Review moderators | Hide and publish reviews; view rooms and guests |
| Managers | Everything in Front desk and Review moderators, plus edit room types and prices, delete nearby places, and read assistant answers |
| Superuser | Everything, including roles, users, and the audit log |

## Production Checklist

Set the following environment variables (see `.env.example`):

| Variable | Value |
|---|---|
| `DJANGO_DEBUG` | `0` |
| `DJANGO_SECRET_KEY` | 50+ random characters |
| `DJANGO_ALLOWED_HOSTS` | your domain(s) |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://your-domain` |
| `CORS_ALLOWED_ORIGINS` | the React site's origin |
| `FRONTEND_URL` | the React site's URL |
| `DJANGO_TIME_ZONE` | the hotel's time zone |
| `DJANGO_BEHIND_PROXY` | `1` if nginx terminates HTTPS |
| `DJANGO_ADMIN_URL` | a custom path, not the default |

With `DJANGO_DEBUG=0`, the app refuses to start without a secret key and allowed hosts. Cookies become Secure, HTTP redirects to HTTPS, and HSTS is enabled.

```bash
python manage.py collectstatic --noinput                     # WhiteNoise serves the admin CSS/JS
python manage.py check --deploy                              # only "HSTS preload" should remain (optional)
gunicorn hotel_api.wsgi --workers 3 --bind 127.0.0.1:8000    # requires: pip install gunicorn
```

**Additional notes**

- **Login lockout:** 5 failed attempts for one username (or 25 per IP address) lock the login for 15 minutes. The counters use Django's cache, so with multiple workers configure a shared cache (Redis or Memcached) in `CACHES`.
- **Database:** use a regular account for `DB_USER` (not root), and back up the whole database, including the `auth_*` tables.
- **Compatibility:** Django 6.x requires **MySQL 8.4+** (or MariaDB 10.11+). Django 6.1 refuses to run on MySQL 8.0.

## Tests

`booking/test_admin.py` contains 22 tests covering pages, read-only rules, actions, groups, and login lockout.

To run all 68 tests:

```bash
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking
```