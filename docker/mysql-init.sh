#!/bin/bash
# Runs once, when the MySQL volume is created (docker-compose.yml mounts backend/db at /sql).
# Same order as seed/load_demo_data.sh: 02 creates the database, then 04, 05, ... in order.
# 01 and 03 are only for migrating the old unnormalized database, so they are skipped.
set -e

echo "Hotel database: running backend/db"
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" < /sql/02_normalized_schema.sql
for f in /sql/[0-9][0-9]_*.sql; do
  case "$(basename "$f")" in 01_*|02_*|03_*) continue ;; esac
  echo "  $(basename "$f")"
  mysql -uroot -p"$MYSQL_ROOT_PASSWORD" hotel_booking < "$f" > /dev/null
done
echo "Hotel database ready"
