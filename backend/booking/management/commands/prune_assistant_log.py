from django.core.management.base import BaseCommand

from booking.assistant_stats import prune


class Command(BaseCommand):
    help = 'Deletes AI assistant questions older than --days days (default 180). Run it e.g. once a month.'

    def add_arguments(self, parser):
        parser.add_argument('--days', type=int, default=180)

    def handle(self, *args, **options):
        n = prune(max(1, options['days']))
        self.stdout.write('Deleted %d old assistant question(s).' % n)
