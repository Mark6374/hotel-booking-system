from django.core.management.base import BaseCommand, CommandError

from booking.nearby import PLACES_FILE, load_places


class Command(BaseCommand):
    help = ('Loads the places near the hotel from backend/db/nearby_places.json into the database. '
            'Places with the same name are updated, never added twice. Safe to run again after git pull.')

    def add_arguments(self, parser):
        parser.add_argument('--replace', action='store_true',
                            help='also delete places that are not in the file (make the database exactly the file)')

    def handle(self, *args, **options):
        if not PLACES_FILE.exists():
            raise CommandError('%s not found. Run "python manage.py export_nearby_places" on the computer '
                               'that has the list, then commit the file.' % PLACES_FILE)
        try:
            added, updated, deleted = load_places(replace=options['replace'])
        except ValueError as e:
            raise CommandError(str(e))
        self.stdout.write(self.style.SUCCESS('Nearby places: %d added, %d updated, %d deleted.' % (added, updated, deleted)))
