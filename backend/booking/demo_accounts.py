"""Passwords of the demo accounts (seed_demo, seed_roles).

They are read from the environment (backend/.env, or the root .env with Docker) and are
never written in the code. Copy the .env.example file to .env to get the demo values.
"""
import os

from django.core.management.base import CommandError

ENV_VARS = {
    'guest': 'DEMO_GUEST_PASSWORD',
    'staff': 'DEMO_STAFF_PASSWORD',
    'admin': 'DEMO_ADMIN_PASSWORD',
}


def demo_password(role):
    name = ENV_VARS[role]
    value = os.environ.get(name, '').strip()
    if not value:
        raise CommandError('%s is not set. Copy backend/.env.example to backend/.env '
                           '(or .env.example to .env for Docker).' % name)
    return value
