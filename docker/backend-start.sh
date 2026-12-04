#!/bin/sh
# Backend container: wait for the hotel tables, prepare Django, load the demo data once, start the server.
set -e

echo "Waiting for the database (backend/db scripts run on the first start)..."
until python manage.py check_db > /dev/null 2>&1; do sleep 3; done
python manage.py check_db

python manage.py migrate --noinput
python manage.py setup_admin_groups

# Demo data only into an empty database, so a restart does not wipe what you changed.
ROOMS=$(python manage.py shell --no-imports -v 0 -c "from booking.models import Room; print(Room.objects.count())")
if [ "$ROOMS" = "0" ]; then
  echo "Empty database: loading the demo data"
  python manage.py seed_demo
  python manage.py seed_roles
  python manage.py load_nearby_places
fi

exec daphne -b 0.0.0.0 -p 8000 hotel_api.asgi:application
