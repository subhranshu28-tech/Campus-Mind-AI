"""Small RFC 6238 TOTP implementation (SHA1 / 6 digits / 30s step).

Kept dependency-free so authentication does not break when optional packages
such as OR-Tools are unavailable.
"""
import base64
import hashlib
import hmac
import re
import secrets
import struct
import time
from urllib.parse import quote, urlencode

DIGITS = 6
PERIOD = 30
CODE_PATTERN = re.compile(r"^\d{6}$")


def generate_secret():
    """Return a fresh base32 secret suitable for authenticator apps."""
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def _decode_secret(secret):
    padded = str(secret).upper() + "=" * (-len(str(secret)) % 8)
    return base64.b32decode(padded, casefold=True)


def code_for_counter(secret, counter):
    digest = hmac.new(
        _decode_secret(secret), counter.to_bytes(8, "big"), hashlib.sha1
    ).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return f"{value % (10 ** DIGITS):0{DIGITS}d}"


def matching_counter(secret, code, window=1, now=None):
    """Return the matching time step, or None. Uses constant-time comparison."""
    candidate_code = str(code or "").strip()
    if not CODE_PATTERN.fullmatch(candidate_code):
        return None
    current = int((time.time() if now is None else now) // PERIOD)
    for counter in range(current - window, current + window + 1):
        if counter < 0:
            continue
        if hmac.compare_digest(code_for_counter(secret, counter), candidate_code):
            return counter
    return None


def provisioning_url(secret, username, issuer="CampusMind AI"):
    label = quote(f"{issuer}:{username}", safe="")
    params = urlencode(
        {
            "secret": secret,
            "issuer": issuer,
            "algorithm": "SHA1",
            "digits": DIGITS,
            "period": PERIOD,
        }
    )
    return f"otpauth://totp/{label}?{params}"
