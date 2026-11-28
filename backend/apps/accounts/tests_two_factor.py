import time

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from . import totp
from .models import College, User

PERIOD = totp.PERIOD


class TwoFactorTests(TestCase):
    def setUp(self):
        cache.clear()
        self.college = College.objects.create(name="2FA College", code="TFA", slug="tfa")
        self.user = User.objects.create_user(
            username="tfa-user",
            email="tfa@example.test",
            password="StrongPass123!",
            role=User.Role.COLLEGE_ADMIN,
            college=self.college,
        )
        self.client = APIClient()

    def _code(self, offset=0):
        self.user.refresh_from_db()
        return totp.code_for_counter(
            self.user.two_factor_secret, int(time.time() // PERIOD) + offset
        )

    def _login(self, client=None):
        client = client or APIClient()
        return client.post(
            "/api/auth/token/",
            {"username": "tfa-user", "password": "StrongPass123!"},
            format="json",
        )

    def _enable(self):
        self.client.force_authenticate(self.user)
        setup = self.client.post("/api/auth/2fa/setup/", {}, format="json")
        self.assertEqual(setup.status_code, 200, setup.data)
        enabled = self.client.post(
            "/api/auth/2fa/enable/", {"code": self._code()}, format="json"
        )
        self.assertEqual(enabled.status_code, 200, enabled.data)
        return enabled.data

    def test_setup_returns_a_secret_without_enabling_two_factor(self):
        self.client.force_authenticate(self.user)
        response = self.client.post("/api/auth/2fa/setup/", {}, format="json")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["secret"])
        self.assertIn("otpauth://", response.data["otpauth_url"])
        self.user.refresh_from_db()
        self.assertFalse(self.user.two_factor_enabled)
        self.assertEqual(self.user.two_factor_secret, response.data["secret"])

    def test_setup_requires_authentication(self):
        self.assertEqual(self.client.post("/api/auth/2fa/setup/", {}, format="json").status_code, 401)

    def test_enable_returns_one_time_recovery_codes(self):
        result = self._enable()

        self.assertTrue(result["enabled"])
        self.assertEqual(len(result["recovery_codes"]), 8)
        self.user.refresh_from_db()
        self.assertTrue(self.user.two_factor_enabled)
        self.assertNotIn(result["recovery_codes"][0], self.user.two_factor_recovery_hashes)

    def test_login_issues_a_challenge_instead_of_tokens(self):
        self._enable()

        response = self._login()

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["two_factor_required"])
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)

    def test_challenge_plus_totp_code_returns_working_tokens(self):
        self._enable()
        challenge = self._login().data["challenge"]
        code = self._code()

        response = APIClient().post(
            "/api/auth/2fa/verify/", {"challenge": challenge, "code": code}, format="json"
        )

        self.assertEqual(response.status_code, 200, response.data)
        profile = APIClient().get(
            "/api/auth/me/", HTTP_AUTHORIZATION=f"Bearer {response.data['access']}"
        )
        self.assertEqual(profile.status_code, 200)
        self.assertTrue(profile.data["two_factor_enabled"])

    def test_a_totp_code_cannot_be_replayed(self):
        self._enable()
        challenge = self._login().data["challenge"]
        code = self._code()

        first = APIClient().post(
            "/api/auth/2fa/verify/", {"challenge": challenge, "code": code}, format="json"
        )
        second = APIClient().post(
            "/api/auth/2fa/verify/", {"challenge": challenge, "code": code}, format="json"
        )

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 400)

    def test_wrong_code_is_rejected(self):
        self._enable()
        challenge = self._login().data["challenge"]

        response = APIClient().post(
            "/api/auth/2fa/verify/", {"challenge": challenge, "code": "000000"}, format="json"
        )

        self.assertEqual(response.status_code, 400)

    def test_recovery_code_works_once(self):
        codes = self._enable()["recovery_codes"]
        challenge = self._login().data["challenge"]
        verify = APIClient()

        first = verify.post(
            "/api/auth/2fa/verify/",
            {"challenge": challenge, "recovery_code": codes[0]},
            format="json",
        )
        self.assertEqual(first.status_code, 200, first.data)
        second = APIClient().post(
            "/api/auth/2fa/verify/",
            {"challenge": challenge, "recovery_code": codes[0]},
            format="json",
        )
        self.assertEqual(second.status_code, 400)

    def test_password_change_invalidates_an_outstanding_challenge(self):
        self._enable()
        challenge = self._login().data["challenge"]
        self.user.set_password("ChangedPass456!")
        self.user.save(update_fields=["password"])

        response = APIClient().post(
            "/api/auth/2fa/verify/", {"challenge": challenge, "code": self._code()}, format="json"
        )

        self.assertEqual(response.status_code, 400)

    def test_tampered_challenge_is_rejected(self):
        self._enable()
        response = APIClient().post(
            "/api/auth/2fa/verify/",
            {"challenge": "not-a-signed-token", "code": self._code()},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_disable_clears_second_factor_and_restores_normal_login(self):
        self._enable()
        self.client.force_authenticate(self.user)

        response = self.client.post(
            "/api/auth/2fa/disable/", {"code": self._code()}, format="json"
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.user.refresh_from_db()
        self.assertFalse(self.user.two_factor_enabled)
        self.assertFalse(self.user.two_factor_secret)
        self.assertFalse(self.user.two_factor_recovery_hashes)
        tokens = self._login()
        self.assertIn("access", tokens.data)

    def test_users_without_two_factor_still_log_in_normally(self):
        tokens = self._login()
        self.assertEqual(tokens.status_code, 200)
        self.assertIn("access", tokens.data)
        self.assertNotIn("two_factor_required", tokens.data)
