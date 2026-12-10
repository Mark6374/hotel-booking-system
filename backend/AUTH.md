# Registration & Login API

## Setup

- **Existing database:** run `db/03_add_guest_password.sql`.
- **Fresh install:** `db/02_normalized_schema.sql` already includes the password column.

Then load the demo data:

```bash
python manage.py seed_demo
```

The demo guests (`saltanat@gmail.com`, `daniel@example.com`, `mei@example.com`) log in with the password from `DEMO_GUEST_PASSWORD` in `backend/.env` (see `backend/.env.example`).

## Endpoints

| Method | URL | Request | Response |
|---|---|---|---|
| POST | `/api/auth/register/` | Body: `first_name`, `last_name`, `email`, `phone`, `password` (min 8 characters, not all digits) | `201` `{token, guest}` or `400` with field errors |
| POST | `/api/auth/login/` | Body: `email`, `password` | `200` `{token, guest}` or `401` `{detail}` |
| GET | `/api/auth/me/` | Header: `Authorization: Bearer <token>` | `200` guest object or `401` |

## Notes

- **Passwords** are stored hashed (PBKDF2).
- **Tokens** are signed, valid for 7 days, and stateless. To log out, the frontend simply discards the token.
- **Rate limiting:** auth endpoints allow 20 requests per minute per IP address.
- **Emails** are case-insensitive.

## Tests

No MySQL is needed:

```bash
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking
```