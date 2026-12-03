"""Review photos, favourite rooms, AI assistant statistics / feedback / nearby places.
Run (no MySQL and no API key needed):
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking.test_new_features
"""
import datetime
import shutil
import tempfile
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test import TransactionTestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from . import assistant, assistant_stats
from .assistant_stats import AssistantAnswer
from .auth import make_token
from .chat import ChatMessage, Conversation
from .favorites import FavoriteRoomType
from .login_lock import LoginLock
from .models import Booking, BookingRoom, Guest, Payment, Room, RoomType
from .nearby import NearbyPlace
from .photos import GuestPhoto
from .review_photos import ReviewPhoto
from .reviews import PENDING, PUBLISHED, RoomReview
from .roles import GuestRole

MODELS = [Guest, GuestRole, GuestPhoto, Conversation, ChatMessage, LoginLock, RoomType, Room, Booking, BookingRoom,
          Payment, RoomReview, ReviewPhoto, FavoriteRoomType, AssistantAnswer, NearbyPlace]
TODAY = datetime.date.today()


def jpeg(size=(2400, 1200), color=(20, 120, 200)):
    out = BytesIO()
    Image.new('RGB', size, color).save(out, 'JPEG')
    return SimpleUploadedFile('room.jpg', out.getvalue(), content_type='image/jpeg')


class Base(TransactionTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        with connection.schema_editor() as editor:
            for m in MODELS:
                editor.create_model(m)

    @classmethod
    def tearDownClass(cls):
        with connection.schema_editor() as editor:
            for m in reversed(MODELS):
                editor.delete_model(m)
        super().tearDownClass()

    def setUp(self):
        cache.clear()
        for m in reversed(MODELS):
            m.objects.all()._raw_delete('default')
        self.media = tempfile.mkdtemp()
        self.override = override_settings(MEDIA_ROOT=self.media)
        self.override.enable()
        self.amina = self._guest('amina@example.com', 'Әмина', 'Сәдуақасова')
        self.daniel = self._guest('daniel@example.com', 'Daniel', 'Brooks')
        self.staff = self._guest('staff@example.com', 'Timur', 'A', 'staff')
        self.admin = self._guest('admin@example.com', 'Aliya', 'N', 'admin')
        self.std = RoomType.objects.create(type_name='Standard', capacity=2, price_per_night=60)
        self.dlx = RoomType.objects.create(type_name='Deluxe', capacity=3, price_per_night=90)
        self.r101 = Room.objects.create(room_number='101', floor=1, room_type=self.std)
        self.r201 = Room.objects.create(room_number='201', floor=2, room_type=self.dlx)

    def tearDown(self):
        self.override.disable()
        shutil.rmtree(self.media, ignore_errors=True)

    def _guest(self, email, first='F', last='L', role=None):
        g = Guest(first_name=first, last_name=last, email=email, phone='+7 700 000 0000')
        g.set_password('Passw0rd!')
        g.save()
        if role:
            GuestRole.objects.create(guest=g, role=role)
        return g

    def api(self, guest=None):
        c = APIClient()
        if guest:
            c.credentials(HTTP_AUTHORIZATION='Bearer ' + make_token(guest))
        return c

    def booking(self, guest, rooms, status='Completed', ci=-10, co=-7, pay=True):
        b = Booking.objects.create(guest=guest, booking_date=datetime.datetime.now().replace(microsecond=0),
                                   check_in=TODAY + datetime.timedelta(days=ci),
                                   check_out=TODAY + datetime.timedelta(days=co), status=status)
        for room in rooms:
            BookingRoom.objects.create(booking=b, room=room, guests_count=2, price_per_night=room.room_type.price_per_night)
        if pay:
            Payment.objects.create(booking=b, amount=sum(r.room_type.price_per_night for r in rooms) * (co - ci),
                                   payment_method='Card', payment_status='Paid', payment_date=b.booking_date)
        return b


# ======================================================================= review photos

class ReviewPhotoTests(Base):
    def review(self, guest=None, status=PENDING):
        guest = guest or self.amina
        b = self.booking(guest, [self.r101])
        return RoomReview.objects.create(booking_room=b.bookingroom.first(), rating=5, comment='Nice', status=status)

    def upload(self, review, guest=None, file=None):
        return self.api(guest or self.amina).post('/api/reviews/%d/photos/' % review.review_id,
                                                  {'photo': file or jpeg()}, format='multipart')

    def test_upload_is_cleaned_and_shown(self):
        rv = self.review()
        r = self.upload(rv)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(len(r.data['photos']), 1)
        url = r.data['photos'][0]['url']
        self.assertTrue(url.startswith('/api/review-photos/'))
        res = self.api().get(url)                         # public, like profile photos
        self.assertEqual(res.status_code, 200)
        img = Image.open(BytesIO(b''.join(res.streaming_content)))
        self.assertEqual(img.format, 'JPEG')
        self.assertEqual(max(img.size), 1600)             # longest side shrunk, shape kept
        self.assertEqual(img.size, (1600, 800))

    def test_at_most_three(self):
        rv = self.review()
        for _ in range(3):
            self.assertEqual(self.upload(rv).status_code, 201)
        r = self.upload(rv)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(ReviewPhoto.objects.count(), 3)

    def test_new_photo_sends_published_review_back_to_moderation(self):
        rv = self.review(status=PUBLISHED)
        self.assertEqual(self.upload(rv).status_code, 201)
        rv.refresh_from_db()
        self.assertEqual(rv.status, PENDING)

    def test_only_the_author(self):
        rv = self.review()
        self.assertEqual(self.upload(rv, self.daniel).status_code, 404)
        self.assertEqual(self.api().post('/api/reviews/%d/photos/' % rv.review_id, {'photo': jpeg()}).status_code, 401)
        rv.status = 'Hidden'
        rv.save()
        self.assertEqual(self.upload(rv).status_code, 403)

    def test_not_a_picture(self):
        rv = self.review()
        bad = SimpleUploadedFile('x.jpg', b'<?php echo 1; ?>', content_type='image/jpeg')
        self.assertEqual(self.upload(rv, file=bad).status_code, 400)
        self.assertEqual(ReviewPhoto.objects.count(), 0)

    def test_delete_photo_and_review_remove_files(self):
        rv = self.review()
        self.upload(rv)
        p2 = self.upload(rv).data['photos'][1]
        folder = Path(self.media) / 'review_photos'
        self.assertEqual(len(list(folder.iterdir())), 2)
        self.assertEqual(self.api(self.daniel).delete('/api/reviews/%d/photos/%d/' % (rv.review_id, p2['photo_id'])).status_code, 404)
        r = self.api(self.amina).delete('/api/reviews/%d/photos/%d/' % (rv.review_id, p2['photo_id']))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data['photos']), 1)
        self.assertEqual(len(list(folder.iterdir())), 1)
        self.assertEqual(self.api(self.amina).delete('/api/reviews/%d/' % rv.review_id).status_code, 204)
        self.assertEqual(list(folder.iterdir()), [])
        self.assertEqual(ReviewPhoto.objects.count(), 0)

    def test_photos_in_public_list(self):
        rv = self.review()
        self.upload(rv)
        self.api(self.admin).post('/api/reviews/%d/moderate/' % rv.review_id, {'status': 'Published'}, format='json')
        r = self.api().get('/api/rooms/%d/reviews/' % self.r101.room_id)
        self.assertEqual(len(r.data['results'][0]['photos']), 1)

    def test_path_tricks(self):
        self.assertEqual(self.api().get('/api/review-photos/..%2F..%2Fsettings.py').status_code, 404)
        self.assertEqual(self.api().get('/api/review-photos/' + 'a' * 32 + '.jpg').status_code, 404)


# ======================================================================= favourites

class FavoriteTests(Base):
    def test_heart_and_unheart(self):
        c = self.api(self.amina)
        self.assertEqual(c.get('/api/favorites/').data, {'room_type_ids': []})
        self.assertEqual(c.put('/api/favorites/%d/' % self.dlx.room_type_id).status_code, 200)
        r = c.put('/api/favorites/%d/' % self.dlx.room_type_id)          # twice is fine
        self.assertEqual(r.data['room_type_ids'], [self.dlx.room_type_id])
        c.put('/api/favorites/%d/' % self.std.room_type_id)
        self.assertEqual(sorted(c.get('/api/favorites/').data['room_type_ids']),
                         sorted([self.std.room_type_id, self.dlx.room_type_id]))
        r = c.delete('/api/favorites/%d/' % self.dlx.room_type_id)
        self.assertEqual(r.data['room_type_ids'], [self.std.room_type_id])
        self.assertEqual(c.delete('/api/favorites/%d/' % self.dlx.room_type_id).status_code, 200)

    def test_private_and_checked(self):
        self.api(self.amina).put('/api/favorites/%d/' % self.dlx.room_type_id)
        self.assertEqual(self.api(self.daniel).get('/api/favorites/').data['room_type_ids'], [])
        self.assertEqual(self.api().get('/api/favorites/').status_code, 401)
        self.assertEqual(self.api(self.amina).put('/api/favorites/9999/').status_code, 404)


# ======================================================================= AI assistant extras

def tool(name, args):
    return SimpleNamespace(type='tool_use', name=name, input=args, id='t1')


def text(t):
    return SimpleNamespace(type='text', text=t)


class FakeClient:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []
        self.messages = SimpleNamespace(create=self.create)

    def create(self, **kw):
        self.calls.append(kw)
        content, stop = self.responses.pop(0)
        return SimpleNamespace(content=content, stop_reason=stop)


ENV = {'ASSISTANT_PROVIDER': 'anthropic', 'ANTHROPIC_API_KEY': 'test', 'GROQ_API_KEY': ''}


class AssistantExtrasTests(Base):
    def ask(self, question, responses):
        fake = FakeClient(responses)
        with mock.patch.dict('os.environ', ENV), mock.patch.object(assistant, '_client', return_value=fake):
            r = APIClient().post('/api/assistant/', {'messages': [{'role': 'user', 'content': question}]}, format='json')
        return r, fake

    def test_nearby_places_come_only_from_the_hotel_list(self):
        NearbyPlace.objects.create(name='Almaly metro', category='transport', walk_minutes=7)
        NearbyPlace.objects.create(name='Old cafe', category='cafe', is_active=False)
        self.assertEqual([p['name'] for p in assistant.run_tool('get_nearby_places', {})['places']], ['Almaly metro'])
        empty = assistant.run_tool('get_nearby_places', {'category': 'cafe'})
        self.assertEqual(empty['places'], [])
        self.assertIn('Do not name any place', empty['note'])
        r, fake = self.ask('Где рядом метро?', [([tool('get_nearby_places', {'category': 'transport'})], 'tool_use'),
                                                ([text('Almaly metro, 7 минут пешком.')], 'end_turn')])
        self.assertEqual(r.status_code, 200)
        self.assertIn('Almaly metro', fake.calls[1]['messages'][-1]['content'][0]['content'])
        self.assertIn('get_nearby_places', [t['name'] for t in fake.calls[0]['tools']])
        row = AssistantAnswer.objects.get()
        self.assertEqual((row.topic, row.lang, row.tools), ('neighborhood', 'ru', 'get_nearby_places'))

    def test_answer_is_logged_without_who_asked(self):
        r, _ = self.ask('How much is a Deluxe room?', [([text('$90 per night.')], 'end_turn')])
        row = AssistantAnswer.objects.get(pk=r.data['answer_id'])
        self.assertEqual((row.question, row.reply, row.topic, row.lang), ('How much is a Deluxe room?', '$90 per night.', 'prices', 'en'))
        self.assertFalse(any(f.name in ('guest', 'guest_id', 'ip') for f in AssistantAnswer._meta.fields))

    def test_feedback_needs_the_token(self):
        r, _ = self.ask('Какие правила отмены?', [([text('Бесплатно до заезда.')], 'end_turn')])
        aid, token = r.data['answer_id'], r.data['feedback_token']
        c = APIClient()
        self.assertEqual(c.post('/api/assistant/feedback/', {'answer_id': aid, 'token': 'x', 'rating': 'down'}, format='json').status_code, 403)
        self.assertEqual(c.post('/api/assistant/feedback/', {'answer_id': aid + 1, 'token': token, 'rating': 'down'}, format='json').status_code, 403)
        self.assertEqual(c.post('/api/assistant/feedback/', {'answer_id': aid, 'token': token, 'rating': 'down'}, format='json').status_code, 200)
        self.assertEqual(AssistantAnswer.objects.get(pk=aid).rating, -1)
        c.post('/api/assistant/feedback/', {'answer_id': aid, 'token': token, 'rating': 'up'}, format='json')
        self.assertEqual(AssistantAnswer.objects.get(pk=aid).rating, 1)
        c.post('/api/assistant/feedback/', {'answer_id': aid, 'token': token, 'rating': 'none'}, format='json')
        self.assertIsNone(AssistantAnswer.objects.get(pk=aid).rating)

    def test_stats_for_admin_only(self):
        for q in ('Где находится отель?', 'где находится   отель', 'Какие правила отмены?'):
            assistant_stats.log_answer(q, 'answer', ['get_hotel_info'])
        bad = AssistantAnswer.objects.filter(question__startswith='Какие').get()
        bad.rating = -1
        bad.save()
        self.assertEqual(self.api(self.staff).get('/api/admin/assistant-stats/').status_code, 403)
        self.assertEqual(self.api().get('/api/admin/assistant-stats/').status_code, 401)
        r = self.api(self.admin).get('/api/admin/assistant-stats/?days=7')
        self.assertEqual(r.status_code, 200)
        self.assertEqual((r.data['total'], r.data['down'], r.data['up']), (3, 1, 0))
        self.assertEqual(r.data['top_questions'][0]['count'], 2)               # the same question, two spellings
        self.assertEqual({t['topic']: t['count'] for t in r.data['topics']}, {'location': 2, 'cancellation': 1})
        self.assertEqual(r.data['disliked'][0]['question'], 'Какие правила отмены?')
        self.assertEqual(r.data['per_day'], [{'date': TODAY.isoformat(), 'count': 3}])

    def test_places_file_round_trip(self):
        from .nearby import export_places, load_places
        NearbyPlace.objects.create(name='Метро «Алмалы»', category='transport', walk_minutes=7, sort_order=10)
        NearbyPlace.objects.create(name='Old', category='cafe', is_active=False)
        path = Path(self.media) / 'places.json'
        self.assertEqual(export_places(path), 2)
        NearbyPlace.objects.filter(name='Old').delete()
        NearbyPlace.objects.filter(name__startswith='Метро').update(walk_minutes=99)
        NearbyPlace.objects.create(name='Extra', category='bank')
        self.assertEqual(load_places(path), (1, 1, 0))                  # Old added again, metro updated
        self.assertEqual(NearbyPlace.objects.get(name__startswith='Метро').walk_minutes, 7)
        self.assertEqual(load_places(path, replace=True), (0, 2, 1))    # Extra deleted
        self.assertEqual(NearbyPlace.objects.count(), 2)

    def test_classify(self):
        c = assistant_stats.classify
        self.assertEqual(c('anything', ['search_rooms']), 'availability')
        self.assertEqual(c('Жақын жерде дәмхана бар ма?', []), 'neighborhood')
        self.assertEqual(c('Can I cancel and get a refund?', ['get_hotel_info']), 'cancellation')
        self.assertEqual(c('Во сколько заезд?', []), 'checkin')
        self.assertEqual(c('Hello', []), 'other')
        self.assertEqual(c('Есть ли парковка?', []), 'hotel')           # not "парк" (a park nearby)
        self.assertEqual(c('Далеко ли парк?', []), 'neighborhood')
        self.assertEqual(assistant_stats.guess_lang('Сәлем'), 'kk')

    def test_prune(self):
        old = AssistantAnswer.objects.create(question='q', reply='a', topic='other')
        AssistantAnswer.objects.filter(pk=old.pk).update(created_at=datetime.datetime.now() - datetime.timedelta(days=200))
        AssistantAnswer.objects.create(question='q2', reply='a', topic='other')
        self.assertEqual(assistant_stats.prune(180), 1)
        self.assertEqual(AssistantAnswer.objects.count(), 1)
