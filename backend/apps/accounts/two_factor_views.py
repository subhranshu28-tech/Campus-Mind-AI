"""Two-factor enrollment and login verification endpoints."""
from django.core import signing
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from . import totp, two_factor
from .models import User

ISSUER = "CampusMind AI"
INVALID_CODE = {"detail": "That code is invalid or has already been used."}


def _bad(detail, code=status.HTTP_400_BAD_REQUEST):
    return Response({"detail": detail}, status=code)


class TwoFactorSetupView(APIView):
    """Generate (or regenerate) a pending TOTP secret for the current user."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "two_factor"

    def post(self, request):
        secret = totp.generate_secret()
        user = request.user
        user.two_factor_secret = secret
        user.two_factor_enabled = False
        user.two_factor_last_counter = 0
        user.save(
            update_fields=[
                "two_factor_secret",
                "two_factor_enabled",
                "two_factor_last_counter",
            ]
        )
        return Response(
            {
                "secret": secret,
                "otpauth_url": totp.provisioning_url(secret, user.username, ISSUER),
                "issuer": ISSUER,
                "digits": totp.DIGITS,
                "period": totp.PERIOD,
            }
        )


class TwoFactorEnableView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "two_factor"

    def post(self, request):
        user = request.user
        if not user.two_factor_secret:
            return _bad("Start two-factor setup before enabling it.")
        counter = totp.matching_counter(user.two_factor_secret, request.data.get("code"))
        if counter is None or counter <= user.two_factor_last_counter:
            return _bad(INVALID_CODE["detail"])
        # Do not consume this step: the user commonly signs in immediately
        # after enrolling with the same code. Replay protection applies to
        # login verification only.
        user.two_factor_enabled = True
        user.two_factor_enabled_at = timezone.now()
        user.save(update_fields=["two_factor_enabled", "two_factor_enabled_at"])
        codes = two_factor.generate_recovery_codes(user)
        # Shown exactly once so they can be stored offline by the user.
        return Response({"enabled": True, "recovery_codes": codes})


class TwoFactorDisableView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "two_factor"

    def post(self, request):
        user = request.user
        code = str(request.data.get("code", "")).strip()
        recovery_code = str(request.data.get("recovery_code", "")).strip()
        if code:
            counter = totp.matching_counter(user.two_factor_secret, code)
            if counter is None:
                return _bad(INVALID_CODE["detail"])
        elif recovery_code:
            if not two_factor.consume_recovery_code(user, recovery_code):
                return _bad(INVALID_CODE["detail"])
        else:
            return _bad("Enter a current code or an unused recovery code.")

        user.two_factor_enabled = False
        user.two_factor_secret = ""
        user.two_factor_last_counter = 0
        user.two_factor_recovery_hashes = ""
        user.two_factor_enabled_at = None
        user.save(
            update_fields=[
                "two_factor_enabled",
                "two_factor_secret",
                "two_factor_last_counter",
                "two_factor_recovery_hashes",
                "two_factor_enabled_at",
            ]
        )
        return Response({"detail": "Two-factor authentication disabled."})


class TwoFactorRecoveryCodesView(APIView):
    """Issue a fresh set of single-use recovery codes."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "two_factor"

    def post(self, request):
        user = request.user
        if not user.two_factor_enabled:
            return _bad("Enable two-factor authentication first.")
        code = str(request.data.get("code", "")).strip()
        recovery_code = str(request.data.get("recovery_code", "")).strip()
        if code:
            counter = totp.matching_counter(user.two_factor_secret, code)
            if counter is None:
                return _bad(INVALID_CODE["detail"])
        elif not (recovery_code and two_factor.consume_recovery_code(user, recovery_code)):
            return _bad(INVALID_CODE["detail"])
        return Response({"recovery_codes": two_factor.generate_recovery_codes(user)})


class TwoFactorVerifyView(APIView):
    """Complete a login using a TOTP or recovery code plus the login challenge."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "two_factor_verify"

    def post(self, request):
        challenge = str(request.data.get("challenge", "")).strip()
        code = str(request.data.get("code", "")).strip()
        recovery_code = str(request.data.get("recovery_code", "")).strip()
        if not challenge or (not code and not recovery_code):
            return _bad("A verification challenge and code are required.")

        try:
            payload = two_factor.load_challenge(challenge)
        except (signing.BadSignature, ValueError, TypeError):
            return _bad("Your verification window expired. Please sign in again.")

        try:
            user = User.objects.select_related("college").get(pk=payload.get("uid"))
        except (User.DoesNotExist, ValueError, TypeError):
            return _bad("Your verification window expired. Please sign in again.")

        if (
            not user.is_active
            or not user.two_factor_enabled
            or not two_factor.challenge_matches(payload, user)
            or (user.college_id and not user.college.is_active)
        ):
            return _bad("Your verification window expired. Please sign in again.")

        if code:
            counter = totp.matching_counter(user.two_factor_secret, code)
            if counter is None or counter <= user.two_factor_last_counter:
                return _bad(INVALID_CODE["detail"])
            user.two_factor_last_counter = counter
            user.save(update_fields=["two_factor_last_counter"])
        elif not two_factor.consume_recovery_code(user, recovery_code):
            return _bad(INVALID_CODE["detail"])

        refresh = RefreshToken.for_user(user)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)})
