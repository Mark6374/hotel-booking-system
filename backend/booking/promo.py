"""Promo codes and discounts (week 14, tester 24B032036).  Tables: db/16_promo_codes.sql.

Rules
  * 7 nights or more  -> 10 % off, no code needed
  * a promo code       -> its own percent (1-50 %), added to the 7+ nights discount
  * together at most 50 % off
  * a code can have an end date (valid_until), a limit of uses (max_uses) and can be switched off
  * one guest can use one code only once; a cancelled booking gives the use back
The price is always counted on the server. The site only shows a preview.

  POST  /api/promo/check/              {"code": "student10"} -> {"code": "STUDENT10", "percent": 10, ...}
  GET   /api/booking-discounts/        discounts of the bookings the viewer may see
  GET   /api/admin/promo-codes/        all codes with how many times each was used   (admin)
  POST  /api/admin/promo-codes/        new code {code, percent, valid_until?, max_uses?} (admin)
  PATCH /api/admin/promo-codes/<id>/   {"is_active": false}                             (admin)
"""
import datetime
import re
from decimal import ROUND_HALF_UP, Decimal

from django.db import IntegrityError, connection, models
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from .models import Booking
from .roles import IsActiveAccount, IsAdmin, role_info

LONG_STAY_NIGHTS = 7
LONG_STAY_PERCENT = 10
MAX_PERCENT = 50
CODE_RE = re.compile(r'^[A-Z0-9]{3,20}$')

# Demo codes, the same as in db/16 (restored by "Reset demo data")
DEMO_CODES = [
    {'code': 'STUDENT10', 'percent': 10, 'valid_until': None, 'max_uses': None, 'is_active': True},
    {'code': 'WINTER20', 'percent': 20, 'valid_until': datetime.date(2027, 2, 28), 'max_uses': None, 'is_active': True},
    {'code': 'VIP45', 'percent': 45, 'valid_until': None, 'max_uses': 5, 'is_active': True},
    {'code': 'ONCE15', 'percent': 15, 'valid_until': None, 'max_uses': 1, 'is_active': True},
    {'code': 'AUTUMN25', 'percent': 25, 'valid_until': datetime.date(2026, 11, 30), 'max_uses': None, 'is_active': True},
    {'code': 'OLD30', 'percent': 30, 'valid_until': None, 'max_uses': None, 'is_active': False},
]


def _today():
    return datetime.date.today()


def _now():
    return datetime.datetime.now().replace(microsecond=0)


class PromoCode(models.Model):
    promo_id = models.AutoField(primary_key=True)
    code = models.CharField(max_length=20, unique=True)
    percent = models.IntegerField()
    valid_until = models.DateField(null=True, blank=True)
    max_uses = models.IntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=_now)

    class Meta:
        managed = False
        db_table = 'promo_code'
        ordering = ('promo_id',)

    def __str__(self):
        return '%s (%d%%)' % (self.code, self.percent)

    def uses(self):
        """Bookings that used this code and were not cancelled."""
        return self.discounts.exclude(booking__status='Cancelled').count()


class BookingDiscount(models.Model):
    # DO_NOTHING: MySQL deletes the row together with the booking (ON DELETE CASCADE in db/16).
    booking = models.OneToOneField(Booking, db_column='booking_id', primary_key=True,
                                   on_delete=models.DO_NOTHING, related_name='discount')
    list_total = models.DecimalField(max_digits=10, decimal_places=2)
    long_stay_percent = models.IntegerField(default=0)
    promo = models.ForeignKey(PromoCode, db_column='promo_id', null=True, blank=True,
                              on_delete=models.DO_NOTHING, related_name='discounts')
    promo_percent = models.IntegerField(default=0)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        managed = False
        db_table = 'booking_discount'

    def __str__(self):
        return 'Booking #%s: -%s' % (self.booking_id, self.discount_amount)


class PromoError(Exception):
    pass


def clean_code(code):
    return re.sub(r'\s+', '', code or '').upper()


def find_valid(code, guest, lock=False):
    """The PromoCode the guest may use now, or PromoError with the reason.
    lock=True (inside the booking transaction): the row is locked, so two bookings at the same
    moment cannot both take the last use of a code."""
    code = clean_code(code)
    if not code:
        raise PromoError('Enter a promo code.')
    if not tables_exist():          # db/16 not run yet
        raise PromoError('Promo code not found.')
    qs = PromoCode.objects.select_for_update() if lock else PromoCode.objects
    p = qs.filter(code=code).first()
    if p is None:
        raise PromoError('Promo code not found.')
    if not p.is_active:
        raise PromoError('This promo code is switched off.')
    if p.valid_until and p.valid_until < _today():
        raise PromoError('This promo code has expired.')
    if p.max_uses is not None and p.uses() >= p.max_uses:
        raise PromoError('This promo code has been used up.')
    if p.discounts.filter(booking__guest_id=guest.guest_id).exclude(booking__status='Cancelled').exists():
        raise PromoError('You have already used this promo code.')
    return p


def count(list_total, nights, promo=None):
    """Discount for a price. Same formula as discountFor() in src/promo.js."""
    long_pct = LONG_STAY_PERCENT if nights >= LONG_STAY_NIGHTS else 0
    promo_pct = promo.percent if promo else 0
    pct = min(MAX_PERCENT, long_pct + promo_pct)
    amount = (Decimal(list_total) * pct / 100).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return {'list_total': Decimal(list_total), 'long_stay_percent': long_pct, 'promo_percent': promo_pct,
            'percent': pct, 'discount_amount': amount, 'total': Decimal(list_total) - amount}


def apply(booking, guest, list_total, nights, code):
    """Inside the booking transaction: checks the code, saves the discount row.
    Returns (price to pay, discount info or None)."""
    promo = find_valid(code, guest, lock=True) if clean_code(code) else None
    c = count(list_total, nights, promo)
    if not c['discount_amount']:
        return list_total, None
    BookingDiscount.objects.create(booking=booking, list_total=c['list_total'],
                                   long_stay_percent=c['long_stay_percent'], promo=promo,
                                   promo_percent=c['promo_percent'], discount_amount=c['discount_amount'])
    return c['total'], _info(c, promo.code if promo else None)


def _info(c, code):
    return {'list_total': str(c['list_total']), 'long_stay_percent': c['long_stay_percent'], 'code': code,
            'promo_percent': c['promo_percent'], 'discount_amount': str(c['discount_amount'])}


def tables_exist():
    return 'promo_code' in connection.introspection.table_names()


def seed_demo_codes():
    """Used by "Reset demo data": the demo codes again, as in db/16. Codes the admin made stay."""
    if not tables_exist():
        return
    for row in DEMO_CODES:
        PromoCode.objects.update_or_create(code=row['code'], defaults={k: v for k, v in row.items() if k != 'code'})


# ---------------------------------------------------------------- API

class PromoCheckThrottle(UserRateThrottle):
    """Guessing codes: at most 10 checks a minute for one account."""
    scope = 'promo_check'
    rate = '10/min'


class PromoCheckView(APIView):
    permission_classes = [IsActiveAccount]
    throttle_classes = [PromoCheckThrottle]

    def post(self, request):
        try:
            p = find_valid(request.data.get('code'), request.user)
        except PromoError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'code': p.code, 'percent': p.percent, 'valid_until': p.valid_until,
                         'long_stay_nights': LONG_STAY_NIGHTS, 'long_stay_percent': LONG_STAY_PERCENT,
                         'max_percent': MAX_PERCENT})


def _discount_row(d):
    return {'booking_id': d.booking_id, 'list_total': str(d.list_total), 'long_stay_percent': d.long_stay_percent,
            'code': d.promo.code if d.promo_id else None, 'promo_percent': d.promo_percent,
            'discount_amount': str(d.discount_amount)}


class BookingDiscountListView(APIView):
    """Staff and admin see all discounts, a guest only those of her bookings, a visitor none."""

    def get(self, request):
        user = request.user
        if not getattr(user, 'guest_id', None):
            return Response([])
        role, active = role_info(user)
        if not active:
            return Response([])
        qs = BookingDiscount.objects.select_related('promo').order_by('booking_id')
        if role not in ('staff', 'admin'):
            qs = qs.filter(booking__guest_id=user.guest_id)
        return Response([_discount_row(d) for d in qs])


def _promo_row(p):
    return {'promo_id': p.promo_id, 'code': p.code, 'percent': p.percent, 'valid_until': p.valid_until,
            'max_uses': p.max_uses, 'uses': p.uses(), 'is_active': p.is_active,
            'expired': bool(p.valid_until and p.valid_until < _today())}


class AdminPromoListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response([_promo_row(p) for p in PromoCode.objects.all()])

    def post(self, request):
        d = request.data
        code = clean_code(d.get('code'))
        if not CODE_RE.match(code):
            return Response({'detail': 'A code is 3-20 Latin letters or digits.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            percent = int(d.get('percent'))
        except (TypeError, ValueError):
            percent = 0
        if not 1 <= percent <= MAX_PERCENT:
            return Response({'detail': 'The discount must be from 1 to 50 %.'}, status=status.HTTP_400_BAD_REQUEST)
        valid_until = None
        if d.get('valid_until'):
            try:
                valid_until = datetime.date.fromisoformat(str(d['valid_until']))
            except ValueError:
                valid_until = datetime.date.min
            if valid_until < _today():
                return Response({'detail': 'The end date cannot be in the past.'}, status=status.HTTP_400_BAD_REQUEST)
        max_uses = None
        if d.get('max_uses') not in (None, ''):
            try:
                max_uses = int(d['max_uses'])
            except (TypeError, ValueError):
                max_uses = 0
            if max_uses < 1:
                return Response({'detail': 'The number of uses must be 1 or more.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            p = PromoCode.objects.create(code=code, percent=percent, valid_until=valid_until, max_uses=max_uses)
        except IntegrityError:
            return Response({'detail': 'This code already exists.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(_promo_row(p), status=status.HTTP_201_CREATED)


class AdminPromoDetailView(APIView):
    permission_classes = [IsAdmin]

    def patch(self, request, pk):
        p = PromoCode.objects.filter(pk=pk).first()
        if p is None:
            return Response({'detail': 'Promo code not found.'}, status=status.HTTP_404_NOT_FOUND)
        if 'is_active' in request.data:
            p.is_active = bool(request.data['is_active'])
            p.save(update_fields=['is_active'])
        return Response(_promo_row(p))
