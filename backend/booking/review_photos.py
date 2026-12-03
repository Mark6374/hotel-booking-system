"""Photos attached to a room review ("this is what my room looked like").

Kept in its own module, like photos.py and reviews.py.  Table: db/12_review_photos.sql.  API: reviews_api.py.

 * At most MAX_PER_REVIEW photos per review.
 * Every upload goes through photos.clean_image(): opened with Pillow, checked, turned the way the camera
   was held, stripped of EXIF/GPS and saved again as a JPEG whose longest side is at most 1600 px.
 * Files live in MEDIA_ROOT/review_photos/<32 random hex characters>.jpg (an address nobody can guess),
   the table review_photo remembers which review each file belongs to.
 * A photo is part of the review text: adding one to a published review sends the review back to the
   moderation queue (Pending), exactly like editing the comment.
"""
import datetime
import uuid
from pathlib import Path

from django.conf import settings
from django.db import models

from .photos import FILE_NAME_RE, PhotoError, _write_atomically, clean_image
from .reviews import RoomReview

MAX_PER_REVIEW = 3
MAX_SIDE = 1600
URL_PREFIX = '/api/review-photos/'


def _now():
    return datetime.datetime.now().replace(microsecond=0)


class ReviewPhoto(models.Model):
    photo_id = models.AutoField(primary_key=True)
    # DO_NOTHING: the API deletes the photos (rows + files) itself before a review; MySQL has ON DELETE CASCADE.
    review = models.ForeignKey(RoomReview, db_column='review_id', on_delete=models.DO_NOTHING, related_name='photos')
    file_name = models.CharField(max_length=40, unique=True)
    created_at = models.DateTimeField(default=_now)

    class Meta:
        managed = False
        db_table = 'review_photo'
        ordering = ('photo_id',)

    def __str__(self):
        return 'Photo %s of review %s' % (self.photo_id, self.review_id)

    @property
    def url(self):
        return URL_PREFIX + self.file_name


def photo_dir():
    path = Path(settings.MEDIA_ROOT) / 'review_photos'
    path.mkdir(parents=True, exist_ok=True)
    return path


def file_path(file_name):
    """Full path of a stored photo, or None when the name is not one we create (no path tricks)."""
    if not FILE_NAME_RE.match(file_name or ''):
        return None
    return photo_dir() / file_name


def _delete_file(file_name):
    path = file_path(file_name)
    if path is not None:
        try:
            path.unlink()
        except FileNotFoundError:
            pass


def payload(review):
    """[{photo_id, url}] of a review (use prefetch_related('photos') for lists)."""
    return [{'photo_id': p.photo_id, 'url': p.url} for p in review.photos.all()]


def add_photo(review, uploaded):
    """Saves one more photo for the review. Raises PhotoError."""
    if ReviewPhoto.objects.filter(review_id=review.review_id).count() >= MAX_PER_REVIEW:
        raise PhotoError('A review can have at most %d photos.' % MAX_PER_REVIEW)
    data = clean_image(uploaded, MAX_SIDE, square=False, quality=85)
    file_name = uuid.uuid4().hex + '.jpg'
    _write_atomically(photo_dir(), file_name, data)
    try:
        return ReviewPhoto.objects.create(review_id=review.review_id, file_name=file_name)
    except BaseException:
        _delete_file(file_name)                         # do not leave a file nobody points to
        raise


def remove_photo(photo):
    name = photo.file_name
    photo.delete()
    _delete_file(name)


def file_names(review):
    """Remember the files BEFORE the review row is deleted (the database deletes the photo rows with it)."""
    return list(ReviewPhoto.objects.filter(review_id=review.review_id).values_list('file_name', flat=True))


def delete_files(names):
    for name in names:
        _delete_file(name)
