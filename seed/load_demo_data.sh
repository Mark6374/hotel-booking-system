#!/usr/bin/env bash
# Builds the hotel_booking database from scratch and fills it with demo data.
# Run from the project root:   bash seed/load_demo_data.sh
# MySQL login is taken from MYSQL_USER / MYSQL_PASSWORD / MYSQL_HOST (default: root, empty password, local socket).
# WARNING: 02_normalized_schema.sql drops and recreates the hotel_booking database.
set -euo pipefail
cd "$(dirname "$0")/.."

MYSQL=(mysql -u "${MYSQL_USER:-root}")
if [ -n "${MYSQL_PASSWORD:-}" ]; then MYSQL+=("-p${MYSQL_PASSWORD}"); fi
if [ -n "${MYSQL_HOST:-}" ]; then MYSQL+=(-h "$MYSQL_HOST" --protocol=tcp); fi   # e.g. 127.0.0.1 in CI
# python3 on macOS / Linux, python on Windows or inside a virtual environment
PY="${PYTHON:-$(command -v python3 || command -v python)}"

echo "1/3 Database tables, triggers and rules (backend/db/02, then 04, 05, ...)"
"${MYSQL[@]}" < backend/db/02_normalized_schema.sql
for f in backend/db/[0-9][0-9]_*.sql; do
  case "$(basename "$f")" in 01_*|02_*|03_*) continue ;; esac   # 01/03 are only for the old unnormalized database
  "${MYSQL[@]}" hotel_booking < "$f" > /dev/null || { echo "Stopped: $f failed" >&2; exit 1; }
done

echo "2/3 Django tables and admin groups"
cd backend
"$PY" manage.py migrate --verbosity 0
"$PY" manage.py setup_admin_groups

echo "3/3 Demo data"
"$PY" manage.py seed_demo            # 3 guests, 3 room types, 6 rooms, 5 bookings with payments
"$PY" manage.py seed_roles           # demo admin and staff accounts
"$PY" manage.py load_nearby_places   # 17 places near the hotel for the AI assistant

echo "Done. Demo logins: see seed/README.md"
