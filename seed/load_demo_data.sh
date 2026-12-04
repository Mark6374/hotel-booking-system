#!/usr/bin/env bash
# Builds the hotel_booking database from scratch and fills it with demo data.
# Run from the project root:   bash seed/load_demo_data.sh
# MySQL login is taken from MYSQL_USER / MYSQL_PASSWORD (default: root, empty password).
# WARNING: 02_normalized_schema.sql drops and recreates the hotel_booking database.
set -euo pipefail
cd "$(dirname "$0")/.."

MYSQL=(mysql -u "${MYSQL_USER:-root}")
if [ -n "${MYSQL_PASSWORD:-}" ]; then MYSQL+=("-p${MYSQL_PASSWORD}"); fi

echo "1/3 Database tables, triggers and rules (backend/db/02, 04-15)"
"${MYSQL[@]}" < backend/db/02_normalized_schema.sql
for f in backend/db/0[4-9]_*.sql backend/db/1[0-5]_*.sql; do
  "${MYSQL[@]}" hotel_booking < "$f" > /dev/null
done

echo "2/3 Django tables and admin groups"
cd backend
python manage.py migrate --verbosity 0
python manage.py setup_admin_groups

echo "3/3 Demo data"
python manage.py seed_demo            # 3 guests, 3 room types, 6 rooms, 5 bookings with payments
python manage.py seed_roles           # demo admin and staff accounts
python manage.py load_nearby_places   # 17 places near the hotel for the AI assistant

echo "Done. Demo logins: see seed/README.md"
