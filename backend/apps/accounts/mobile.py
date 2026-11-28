"""Normalisation helpers for signing in with a mobile number."""
import re

from django.db.models import Q

MIN_DIGITS = 7
MAX_DIGITS = 15


def normalize_mobile(value):
    """Strip formatting and return canonical digits, or "" when invalid."""
    digits = re.sub(r"[^0-9]", "", str(value or ""))
    if MIN_DIGITS <= len(digits) <= MAX_DIGITS:
        return digits
    return ""


def looks_like_mobile(identifier):
    """Only treat identifiers with no letters as a potential mobile number."""
    text = str(identifier or "").strip()
    if not text or re.search(r"[A-Za-z]", text):
        return False
    return bool(normalize_mobile(text))


def _mobile_matches(digits):
    from .models import User

    # Accept the full stored number (usually with a country code) and the
    # national number a user is likely to type at sign-in.
    return User.objects.filter(Q(mobile_number=digits) | Q(mobile_number__endswith=digits))


def find_user_by_mobile(value):
    """Resolve a formatted, full, or national mobile number to one user."""
    digits = normalize_mobile(value)
    if not digits:
        return None
    # An exact match wins over an ambiguous suffix; no match is anonymous.
    from .models import User

    exact = User.objects.filter(mobile_number=digits).first()
    if exact:
        return exact
    matches = list(_mobile_matches(digits)[:2])
    return matches[0] if len(matches) == 1 else None


def mobile_number_taken(digits, exclude_pk=None):
    """Return True when another account uses this number or a suffix of it."""
    if not digits:
        return False
    queryset = _mobile_matches(digits)
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    return queryset.exists()
