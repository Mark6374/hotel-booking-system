"""Places near the hotel (cafes, transport, sights...) that the HOTEL keeps up to date.

The AI assistant answers "where can I eat nearby?" / "how do I get to the metro?" only from this list
(tool get_nearby_places in assistant.py), so it never invents a cafe that does not exist.
Staff edit the list in the Django admin -> "Nearby places".  Table: db/15_nearby_places.sql.
"""
import json
from pathlib import Path

from django.db import models, transaction

CATEGORIES = (
    ('cafe', 'Cafe / coffee'),
    ('restaurant', 'Restaurant'),
    ('transport', 'Transport (metro, bus, taxi, airport)'),
    ('attraction', 'Sight / attraction'),
    ('park', 'Park / walk'),
    ('shop', 'Shop / supermarket / market'),
    ('pharmacy', 'Pharmacy / health'),
    ('bank', 'Bank / ATM / exchange'),
    ('other', 'Other'),
)
CATEGORY_IDS = tuple(c for c, _ in CATEGORIES)

ASSISTANT_MAX_PLACES = 40
ASSISTANT_FIELDS = ('name', 'category', 'description', 'address', 'walk_minutes', 'distance_m')
NO_PLACES_NOTE = (
    'The hotel has not listed any places of this kind. Say you do not know and suggest '
    'asking the front desk. Do not name any place yourself.'
)


class NearbyPlace(models.Model):
    place_id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=20, choices=CATEGORIES)
    description = models.CharField(max_length=300, blank=True, default='',
                                   help_text='What a guest should know: what it is, prices, opening hours, tips.')
    address = models.CharField(max_length=150, blank=True, default='')
    walk_minutes = models.PositiveSmallIntegerField(null=True, blank=True, help_text='On foot from the hotel.')
    distance_m = models.PositiveIntegerField(null=True, blank=True, help_text='Metres from the hotel.')
    is_active = models.BooleanField(default=True, help_text='Untick to hide it from the assistant (closed, moved...).')
    sort_order = models.PositiveSmallIntegerField(default=100, help_text='Smaller numbers are suggested first.')

    class Meta:
        managed = False
        db_table = 'nearby_place'
        ordering = ('category', 'sort_order', 'walk_minutes', 'name')
        verbose_name = 'nearby place'
        verbose_name_plural = 'nearby places'

    def __str__(self):
        return self.name


def places_for_assistant(category=None):
    """What the model gets: only active places, only what the hotel wrote."""
    qs = NearbyPlace.objects.filter(is_active=True)
    if category in CATEGORY_IDS:
        qs = qs.filter(category=category)
    # values() reads only the needed columns and returns plain dicts (no model instances).
    places = list(qs.values(*ASSISTANT_FIELDS)[:ASSISTANT_MAX_PLACES])
    out = {'places': places, 'categories': list(CATEGORY_IDS)}
    if not places:
        out['note'] = NO_PLACES_NOTE
    return out


# ---------------------------------------------------------------- the list as a file in the project
# backend/db/nearby_places.json is the hotel's list kept in git, so every computer gets the same places:
#   python manage.py export_nearby_places   database -> file (after editing the places in the admin)
#   python manage.py load_nearby_places     file -> database (on another computer, after git pull)
PLACES_FILE = Path(__file__).resolve().parent.parent / 'db' / 'nearby_places.json'
FIELDS = ('name', 'category', 'description', 'address', 'walk_minutes', 'distance_m', 'is_active', 'sort_order')


def export_places(path=PLACES_FILE):
    """Writes all places to a JSON file. Returns the number of places written."""
    rows = list(NearbyPlace.objects.order_by('category', 'sort_order', 'name').values(*FIELDS))
    Path(path).write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return len(rows)


def load_places(path=PLACES_FILE, replace=False):
    """Adds the places of the file. A place with the same name is updated, not added twice.
    replace=True first deletes the places that are not in the file. Returns (added, updated, deleted).

    Everything runs in one transaction: if any row is invalid, nothing is changed."""
    rows = json.loads(Path(path).read_text(encoding='utf-8'))

    # Check every row first, so a bad row fails before anything is written.
    for row in rows:
        if row.get('category') not in CATEGORY_IDS:
            raise ValueError('Unknown category %r for %r' % (row.get('category'), row.get('name')))

    added = updated = deleted = 0
    with transaction.atomic():
        for row in rows:
            data = {f: row[f] for f in FIELDS if f in row}
            _, created = NearbyPlace.objects.update_or_create(name=data.pop('name'), defaults=data)
            if created:
                added += 1
            else:
                updated += 1
        if replace:
            deleted = NearbyPlace.objects.exclude(name__in=[r['name'] for r in rows]).delete()[0]
    return added, updated, deleted