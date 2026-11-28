"""Login challenges and single-use recovery codes for two-factor auth."""
import hashlib
import hmac
import secrets

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.core import signing

CHALLENGE_SALT = "campusmind-2fa-login"
CHALLENGE_MAX_AGE = 300  # seconds


def _password_fingerprint(user):
    """Opaque, secret-keyed marker: never put a password hash in a response."""
    return hmac.new(
        settings.SECRET_KEY.encode(), user.password.encode(), hashlib.sha256
    ).hexdigest()


def issue_challenge(user):
    """Bind a short-lived challenge to the user's current password."""
    return signing.dumps(
        {"uid": user.pk, "pwd": _password_fingerprint(user)}, salt=CHALLENGE_SALT
    )


def load_challenge(token):
    """Raise signing.BadSignature / SignatureExpired when invalid or stale."""
    return signing.loads(token, salt=CHALLENGE_SALT, max_age=CHALLENGE_MAX_AGE)


def challenge_matches(payload, user):
    return (
        str(payload.get("uid")) == str(user.pk)
        and hmac.compare_digest(str(payload.get("pwd", "")), _password_fingerprint(user))
    )


def generate_recovery_codes(user, count=8):
    """Replace the stored recovery codes and return the plaintext values once."""
    codes = [
        f"{secrets.token_hex(3).upper()}-{secrets.token_hex(3).upper()}"
        for _ in range(count)
    ]
    user.two_factor_recovery_hashes = "\n".join(
        make_password(code) for code in codes
    )
    user.save(update_fields=["two_factor_recovery_hashes"])
    return codes


def consume_recovery_code(user, code):
    """Return True and remove the code if it matches one of the stored hashes."""
    candidate = str(code or "").strip().upper()
    if not candidate:
        return False
    hashes = user.two_factor_recovery_hashes.splitlines()
    for index, hashed in enumerate(hashes):
        if check_password(candidate, encoded=hashed):
            hashes.pop(index)
            user.two_factor_recovery_hashes = "\n".join(hashes)
            user.save(update_fields=["two_factor_recovery_hashes"])
            return True
    return False


def recovery_count(user):
    return len(user.two_factor_recovery_hashes.splitlines())
