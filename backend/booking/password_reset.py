"""Forgot-password flow for the React frontend.

1. POST /api/auth/password-reset/          {email}
   Always answers the same way, so nobody can test which emails have accounts.
   For an active account with a password it emails a link to
   FRONTEND_URL/#reset?token=...  (no SMTP configured -> printed in the runserver console).
   The email is sent in a background thread, so response time does not reveal
   whether the account exists. With DEBUG on, the token is also returned as
   `debug_token` so the demo works without email.

2. POST /api/auth/password-reset/confirm/  {token, new_password}
   The token is signed, valid for 1 hour, and tied to the current password hash,
   so it stops working once it has been used (or the password changed another way).
"""
import hashlib
import logging
import threading

from django.conf import settings
from django.core import signing
from django.core.mail import get_connection, send_mail
from django.utils.crypto import constant_time_compare
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from . import login_lock
from .models import Guest
from .roles import role_info

logger = logging.getLogger(__name__)

RESET_SALT = 'hotel_api.password_reset'
RESET_MAX_AGE = 60 * 60  # 1 hour
SENT = 'If an account with that email exists, we sent a link to reset the password. It works for 1 hour.'
FROM_EMAIL = getattr(settings, 'DEFAULT_FROM_EMAIL', 'no-reply@junipercourt.example')


class PasswordResetThrottle(AnonRateThrottle):
    scope = 'password_reset'  # rate in settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']


def _fingerprint(guest):
    return hashlib.sha256((guest.password or '').encode()).hexdigest()[:16]


def _can_reset(guest):
    """One place for the eligibility rule (was duplicated in two spots)."""
    return bool(guest and guest.password and role_info(guest)[1])


def make_reset_token(guest):
    return signing.dumps({'gid': guest.guest_id, 'pw': _fingerprint(guest)}, salt=RESET_SALT)


def guest_from_reset_token(token):
    try:
        data = signing.loads(token, salt=RESET_SALT, max_age=RESET_MAX_AGE)
        guest = Guest.objects.get(pk=data['gid'])
        pw = data['pw']
    except (signing.BadSignature, Guest.DoesNotExist, KeyError, TypeError, ValueError):
        return None
    if not _can_reset(guest) or not constant_time_compare(pw, _fingerprint(guest)):
        return None
    return guest


def _mail_connection():
    smtp = settings.EMAIL_BACKEND == 'django.core.mail.backends.smtp.EmailBackend'
    if smtp and not getattr(settings, 'EMAIL_HOST_USER', ''):
        return get_connection('django.core.mail.backends.console.EmailBackend')
    return get_connection()


def _send_reset_email(first_name, email, link):
    try:
        send_mail(
            'Reset your Juniper Court password',
            f'Hello {first_name},\n\n'
            f'Open this link to choose a new password (valid for 1 hour):\n{link}\n\n'
            'If you did not ask for this, ignore this email. Your password stays the same.\n',
            FROM_EMAIL, [email], connection=_mail_connection(),
        )
    except Exception:
        # Never let mail errors change the response, but do record them.
        logger.exception('Could not send the password reset email to %s', email)


def _in_background(func, *args):
    """Run func in a daemon thread. Tests patch this to run it at once."""
    threading.Thread(target=func, args=args, daemon=True).start()


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PasswordResetThrottle]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        if '@' not in email:
            return Response({'detail': 'Enter your email.'}, status=status.HTTP_400_BAD_REQUEST)

        body = {'detail': SENT}
        guest = Guest.objects.filter(email__iexact=email).first()
        if _can_reset(guest):
            token = make_reset_token(guest)
            base = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
            # Send off the request thread: SMTP latency no longer blocks the
            # response, and response time no longer reveals whether the account exists.
            _in_background(_send_reset_email, guest.first_name, guest.email, f'{base}/#reset?token={token}')
            if settings.DEBUG:
                body['debug_token'] = token
        return Response(body)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        token = request.data.get('token') or ''
        new = request.data.get('new_password') or ''
        guest = guest_from_reset_token(token)
        if guest is None:
            return Response({'detail': 'This reset link is invalid, expired or already used. Ask for a new one.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if len(new) < 8 or new.isdigit():
            return Response({'detail': 'Use at least 8 characters, not only digits.'},
                            status=status.HTTP_400_BAD_REQUEST)
        guest.set_password(new)
        guest.save(update_fields=['password'])
        login_lock.clear(guest)  # the owner proved who they are: unlock at once
        return Response({'detail': 'Password changed. You can log in with the new password.'})
