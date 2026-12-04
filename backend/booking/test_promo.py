"""14 tests for promo codes and discounts (promo.py), tester 24B032036, week 14.

Rules: 7+ nights = 10 % off; a promo code adds its percent; at most 50 %;
a code can expire, be switched off or be used up; one guest uses a code once.
Standard room = $60 a night.

Run (no MySQL needed):
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking.test_promo -v 2
"""
import datetime
from decimal import Decimal

from django.core.cache import cache
from django.db import connection
from django.test import TransactionTestCase
from rest_framework.test import APIClient

from .auth import make_token
from .models import Booking, BookingRoom, Guest, Payment, Room, RoomType
from .promo import BookingDiscount, PromoCode, seed_demo_codes
from .roles import GuestRole

CREATE = '/api/bookings/create/'
CHECK = '/api/promo/check/'
ADMIN = '/api/admin/promo-codes/'
MODELS = [Guest, GuestRole, RoomType, Room, Booking, BookingRoom, Payment, PromoCode, BookingDiscount]
TODAY = datetime.date.today()


class PromoTests(TransactionTestCase):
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
        cache.clear()   # promo checks are limited to 10 a minute
        for m in reversed(MODELS):
            m.objects.all()._raw_delete('default')
        std = RoomType.objects.create(type_name='Standard', capacity=2, price_per_night=60)
        for i in range(1, 7):
            Room.objects.create(room_id=i, room_number=str(100 + i), floor=1, room_type=std)
        self.amina = self._account('amina@example.com')
        self.daniel = self._account('daniel@example.com')
        self.admin = self._account('admin@example.com', role='admin')
        seed_demo_codes()
        # dates that work on any day the tests are run
        PromoCode.objects.filter(code='WINTER20').update(valid_until=TODAY + datetime.timedelta(days=30))
        PromoCode.objects.filter(code='AUTUMN25').update(valid_until=TODAY - datetime.timedelta(days=1))
        self.room = 0

    def tearDown(self):
        cache.clear()

    def _account(self, email, role=None):
        g = Guest.objects.create(first_name='F', last_name='L', email=email, phone='+7 700 000 0000')
        if role:
            GuestRole.objects.create(guest=g, role=role)
        return g

    def client_of(self, guest=None):
        c = APIClient()
        if guest:
            c.credentials(HTTP_AUTHORIZATION='Bearer ' + make_token(guest))
        return c

    def book(self, guest, nights, code='', **extra):
        """Books one free Standard room (a new room every time) for `nights` nights."""
        self.room += 1
        ci = TODAY + datetime.timedelta(days=10)
        body = {'check_in': str(ci), 'check_out': str(ci + datetime.timedelta(days=nights)),
                'rooms': [{'room_id': self.room, 'guests_count': 1}], 'payment_method': 'Card',
                'card_number': '4242 4242 4242 4242', 'promo_code': code, **extra}
        return self.client_of(guest).post(CREATE, body, format='json')

    def check(self, guest, code):
        return self.client_of(guest).post(CHECK, {'code': code}, format='json')

    def paid(self, r):
        return Payment.objects.get(booking_id=r.data['booking_id']).amount

    # ---------------------------------------------------------------- 7+ nights

    def test_01_six_nights_no_discount(self):
        r = self.book(self.amina, 6)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(self.paid(r), Decimal('360.00'))
        self.assertIsNone(r.data['discount'])
        self.assertFalse(BookingDiscount.objects.exists())

    def test_02_seven_nights_get_10_percent_without_code(self):
        r = self.book(self.amina, 7)
        self.assertEqual(self.paid(r), Decimal('378.00'))            # 420 - 10 %
        d = BookingDiscount.objects.get(booking_id=r.data['booking_id'])
        self.assertEqual((d.list_total, d.long_stay_percent, d.promo_id, d.discount_amount),
                         (Decimal('420.00'), 10, None, Decimal('42.00')))

    # ---------------------------------------------------------------- promo code

    def test_03_promo_code_takes_its_percent_off(self):
        r = self.book(self.amina, 3, 'STUDENT10')
        self.assertEqual(self.paid(r), Decimal('162.00'))            # 180 - 10 %
        self.assertEqual(r.data['discount']['code'], 'STUDENT10')
        self.assertIn('Apply the discount (7+ nights, promo code)', [s['label'] for s in r.data['log']])

    def test_04_small_letters_and_spaces_are_fine(self):
        self.assertEqual(self.check(self.amina, ' student10 ').data['code'], 'STUDENT10')
        self.assertEqual(self.paid(self.book(self.amina, 3, 'stu dent10')), Decimal('162.00'))

    def test_05_code_and_long_stay_add_up(self):
        r = self.book(self.amina, 7, 'WINTER20')
        self.assertEqual(self.paid(r), Decimal('294.00'))            # 420 - (10 + 20) %

    def test_06_never_more_than_50_percent(self):
        r = self.book(self.amina, 7, 'VIP45')                         # 10 + 45 = 55 -> 50
        self.assertEqual(self.paid(r), Decimal('210.00'))
        self.assertEqual(BookingDiscount.objects.get(booking_id=r.data['booking_id']).discount_amount, Decimal('210.00'))

    # ---------------------------------------------------------------- wrong codes

    def test_07_unknown_code_nothing_is_saved(self):
        self.assertEqual(self.check(self.amina, 'FREE100').data['detail'], 'Promo code not found.')
        r = self.book(self.amina, 3, 'FREE100')
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data['detail'], 'Promo code not found.')
        self.assertEqual(r.data['log'][-1]['label'], 'ROLLBACK')
        self.assertEqual((Booking.objects.count(), Payment.objects.count(), BookingRoom.objects.count()), (0, 0, 0))

    def test_08_expired_and_switched_off_codes_are_refused(self):
        self.assertEqual(self.check(self.amina, 'AUTUMN25').data['detail'], 'This promo code has expired.')
        self.assertEqual(self.check(self.amina, 'OLD30').data['detail'], 'This promo code is switched off.')
        self.assertEqual(self.book(self.amina, 3, 'AUTUMN25').status_code, 409)

    def test_09_code_with_one_use_is_used_up_cancel_gives_it_back(self):
        first = self.book(self.amina, 3, 'ONCE15')
        self.assertEqual(self.paid(first), Decimal('153.00'))
        self.assertEqual(self.check(self.daniel, 'ONCE15').data['detail'], 'This promo code has been used up.')
        self.client_of(self.amina).post('/api/bookings/%d/cancel/' % first.data['booking_id'])
        self.assertEqual(self.check(self.daniel, 'ONCE15').status_code, 200)

    def test_10_one_guest_uses_a_code_only_once(self):
        self.assertEqual(self.book(self.amina, 3, 'STUDENT10').status_code, 201)
        again = self.book(self.amina, 3, 'STUDENT10')
        self.assertEqual((again.status_code, again.data['detail']), (409, 'You have already used this promo code.'))
        self.assertEqual(self.book(self.daniel, 3, 'STUDENT10').status_code, 201)    # another guest can

    # ---------------------------------------------------------------- admin

    def test_11_only_admin_creates_and_switches_off_codes(self):
        admin, guest = self.client_of(self.admin), self.client_of(self.amina)
        self.assertEqual(guest.post(ADMIN, {'code': 'HACK50', 'percent': 50}, format='json').status_code, 403)
        r = admin.post(ADMIN, {'code': 'new5', 'percent': 5, 'max_uses': 3}, format='json')
        self.assertEqual((r.status_code, r.data['code'], r.data['uses']), (201, 'NEW5', 0))
        bad = [{'code': 'NEW5', 'percent': 5},                                   # already exists
               {'code': 'AB', 'percent': 5},                                     # too short
               {'code': 'BIG', 'percent': 60},                                   # more than 50 %
               {'code': 'PAST', 'percent': 5, 'valid_until': str(TODAY - datetime.timedelta(days=1))}]
        self.assertEqual([admin.post(ADMIN, b, format='json').status_code for b in bad], [400, 400, 400, 400])
        admin.patch(ADMIN + '%d/' % r.data['promo_id'], {'is_active': False}, format='json')
        self.assertEqual(self.check(self.amina, 'NEW5').data['detail'], 'This promo code is switched off.')

    # ---------------------------------------------------------------- safety

    def test_12_guest_sees_only_her_own_discounts(self):
        mine = self.book(self.amina, 3, 'STUDENT10').data['booking_id']
        self.book(self.daniel, 7)
        see = lambda who: [d['booking_id'] for d in self.client_of(who).get('/api/booking-discounts/').data]
        self.assertEqual(see(self.amina), [mine])
        self.assertEqual(len(see(self.daniel)), 1)
        self.assertNotIn(mine, see(self.daniel))
        self.assertEqual(see(None), [])
        self.assertEqual(len(see(self.admin)), 2)

    def test_13_site_cannot_send_its_own_price(self):
        r = self.book(self.amina, 3, 'STUDENT10', total=1, discount_amount=179, percent=99)
        self.assertEqual(self.paid(r), Decimal('162.00'))

    def test_14_guessing_codes_is_limited(self):
        codes = [self.check(self.amina, 'GUESS%d' % i).status_code for i in range(11)]
        self.assertEqual(codes[:10], [400] * 10)
        self.assertEqual(codes[10], 429)
