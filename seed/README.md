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

| Role | E-mail | Password |
| --- | --- | --- |
| Guest | daniel@example.com | demo12345 |
| Staff | staff@junipercourt.example | Staff12345 |
| Admin | admin@junipercourt.example | Admin12345 |

These passwords exist only in the demo data on your own computer. The Django admin panel (`/admin/`) uses its own users: create one with `python manage.py createsuperuser`.
