from django.core.management.base import BaseCommand

from booking.nearby import PLACES_FILE, export_places


class Command(BaseCommand):
    help = ('Saves the places near the hotel (admin -> Nearby places) to backend/db/nearby_places.json, '
            'so they can be committed to git and loaded on other computers with load_nearby_places.')

    def handle(self, *args, **options):
        n = export_places()
        self.stdout.write(self.style.SUCCESS('Saved %d place(s) to %s' % (n, PLACES_FILE)))
