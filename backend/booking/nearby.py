"""Places near the hotel (cafes, transport, sights...) that the HOTEL keeps up to date.

The AI assistant answers "where can I eat nearby?" / "how do I get to the metro?" only from this list
(tool get_nearby_places in assistant.py), so it never invents a cafe that does not exist.
Staff edit the list in the Django admin -> "Nearby places".  Table: db/15_nearby_places.sql.
"""
from django.db import models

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
    places = [{
        'name': p.name, 'category': p.category, 'description': p.description, 'address': p.address,
        'walk_minutes': p.walk_minutes, 'distance_m': p.distance_m,
    } for p in qs[:40]]
    out = {'places': places, 'categories': list(CATEGORY_IDS)}
    if not places:
        out['note'] = ('The hotel has not listed any places of this kind. Say you do not know and suggest '
                       'asking the front desk. Do not name any place yourself.')
    return out
