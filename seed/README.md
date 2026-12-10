# Seed (demo data)

One command builds the database and fills it with demo data:

```bash
bash seed/load_demo_data.sh                                   # MySQL user root, empty password
MYSQL_USER=hotel MYSQL_PASSWORD=... bash seed/load_demo_data.sh   # another MySQL user
```

`backend/.env` must already exist (copy `backend/.env.example`). The script drops and recreates the `hotel_booking` database.

## What is loaded

| Data | Source |
| --- | --- |
| Tables, keys, CHECK rules, triggers | [backend/db/](../backend/db/) `02`, `04`–`15` |
| 3 demo guests, 3 room types, 6 rooms, 5 bookings, 5 payments, 1 review | [seed_demo.py](../backend/booking/management/commands/seed_demo.py) |
| Demo admin and staff accounts | [seed_roles.py](../backend/booking/management/commands/seed_roles.py) |
| 17 places near the hotel (cafes, restaurants, transport, sights) | [backend/db/nearby_places.json](../backend/db/nearby_places.json) via `load_nearby_places` |

## Demo logins (local demo data only)

| Role | E-mail | Password (from `backend/.env`) |
| --- | --- | --- |
| Guest | daniel@example.com (also saltanat@gmail.com, mei@example.com) | `DEMO_GUEST_PASSWORD` |
| Staff | staff@junipercourt.example | `DEMO_STAFF_PASSWORD` |
| Admin | admin@junipercourt.example | `DEMO_ADMIN_PASSWORD` |

The passwords are not in the code: the seed commands read them from `backend/.env` (the demo values are in `backend/.env.example`), and stop with a clear message if they are missing. They exist only in the demo data on your own computer; change them before a site is public. The Django admin panel (`/admin/`) uses its own users: create one with `python manage.py createsuperuser`.
