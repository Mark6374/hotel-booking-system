"""python manage.py check_db

Checks the database connection and that the tables of the hotel exist.
Exit code 0 = OK, 1 = problem (so CI and Docker health checks can use it).
Works with MySQL (production) and SQLite (tests / demo).
"""
from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from django.db.utils import Error as DbError

REQUIRED_TABLES = ['guest', 'room_type', 'room', 'booking', 'booking_room', 'payment']


class Command(BaseCommand):
    help = 'Checks the database connection and the main hotel tables.'

    def handle(self, *args, **options):
        s = connection.settings_dict
        self.stdout.write('Engine : %s' % s['ENGINE'])
        self.stdout.write('Name   : %s' % s['NAME'])
        if s.get('HOST'):
            self.stdout.write('Host   : %s:%s' % (s['HOST'], s.get('PORT')))

        try:
            with connection.cursor() as cur:
                cur.execute('SELECT 1')
                cur.fetchone()
                tables = set(connection.introspection.table_names(cur))
        except DbError as exc:
            raise CommandError('Cannot connect to the database: %s' % exc)

        self.stdout.write(self.style.SUCCESS('Connection OK (%s)' % connection.vendor))

        missing = [t for t in REQUIRED_TABLES if t not in tables]
        if missing:
            raise CommandError('Missing tables: %s. Run backend/db/02_normalized_schema.sql first.' % ', '.join(missing))

        with connection.cursor() as cur:
            for t in REQUIRED_TABLES:
                cur.execute('SELECT COUNT(*) FROM %s' % connection.ops.quote_name(t))
                self.stdout.write('  %-13s %s rows' % (t, cur.fetchone()[0]))
        self.stdout.write(self.style.SUCCESS('All %d tables found.' % len(REQUIRED_TABLES)))
