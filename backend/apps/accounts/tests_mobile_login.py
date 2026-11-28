import time

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from . import totp
from .models import College, User

PASSWORD = "StrongPass123!"


class MobileLoginTests(TestCase):
    def setUp(self):
        cache.clear()
        self.college = College.objects.create(name="Mobile College", code="MOB", slug="mobile")
        self.user = User.objects.create_user(
            username="mobile-user",
            email="mobile@example.test",
            password=PASSWORD,
            mobile_number="919876543210",
            role=User.Role.COLLEGE_ADMIN,
            college=self.college,
        )
        self.client = APIClient()

    def _login(self, identifier):
        return APIClient().post(
            "/api/auth/token/", {"username": identifier, "password": PASSWORD}, format="json"
        )

    def test_can_sign_in_with_digits_only(self):
        response = self._login("919876543210")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn("access", response.data)

    def test_can_sign_in_with_formatted_number(self):
        for identifier in ("+91 98765 43210", "91-98765-43210", "(91) 98765 43210"):
            response = self._login(identifier)
            self.assertEqual(response.status_code, 200, (identifier, response.data))
            self.assertIn("access", response.data)

    def test_can_sign_in_with_national_number(self):
        response = self._login("98765 43210")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn("access", response.data)

    def test_username_login_still_works(self):
        response = self._login("mobile-user")
        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)

    def test_unknown_number_returns_the_generic_credential_error(self):
        response = self._login("900000000000")
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("mobile", str(response.data).lower())

    def test_two_factor_challenge_also_works_with_mobile_login(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.post("/api/auth/2fa/setup/", {}, format="json").status_code, 200)
        self.user.refresh_from_db()
        code = totp.code_for_counter(self.user.two_factor_secret, int(time.time() // 30))
        self.assertEqual(
            self.client.post("/api/auth/2fa/enable/", {"code": code}, format="json").status_code,
            200,
        )

        challenge = self._login("+91 98765 43210").data["challenge"]
        verified = APIClient().post(
            "/api/auth/2fa/verify/", {"challenge": challenge, "code": code}, format="json"
        )
        self.assertEqual(verified.status_code, 200, verified.data)

    def test_profile_can_set_and_normalize_a_mobile_number(self):
        self.user.mobile_number = None
        self.user.save(update_fields=["mobile_number"])
        self.client.force_authenticate(self.user)

        response = self.client.patch(
            "/api/auth/me/", {"mobile_number": "+91 88888 77777"}, format="json"
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["mobile_number"], "918888877777")
        self.assertEqual(self._login("918888877777").status_code, 200)

    def test_duplicate_mobile_number_is_rejected(self):
        User.objects.create_user(username="other", email="other@example.test", password=PASSWORD, mobile_number="918888877777")
        self.client.force_authenticate(self.user)

        response = self.client.patch("/api/auth/me/", {"mobile_number": "+91 88888 77777"}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("already registered", str(response.data))

    def test_invalid_mobile_number_is_rejected(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch("/api/auth/me/", {"mobile_number": "abc"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_clearing_mobile_number_disables_mobile_login(self):
        self.client.force_authenticate(self.user)
        response = self.client.patch("/api/auth/me/", {"mobile_number": ""}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["mobile_number"])
        self.assertEqual(self._login("919876543210").status_code, 401)

    def test_college_registration_accepts_a_mobile_number(self):
        payload = {
            "college_name": "New Mobile College",
            "college_code": "NMC",
            "admin_name": "Asha Rao",
            "username": "new-admin",
            "email": "new-admin@example.test",
            "mobile_number": "+91 70000 60000",
            "password": "A-long-password-123",
        }
        response = APIClient().post("/api/auth/register-college/", payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["user"]["mobile_number"], "917000060000")
        login = APIClient().post(
            "/api/auth/token/",
            {"username": "+91 70000 60000", "password": "A-long-password-123"},
            format="json",
        )
        self.assertEqual(login.status_code, 200, login.data)

    def test_duplicate_mobile_number_rejected_at_registration(self):
        payload = {
            "college_name": "Another College",
            "college_code": "ANC",
            "admin_name": "Ravi Rao",
            "username": "another-admin",
            "email": "another@example.test",
            "mobile_number": "919876543210",
            "password": "A-long-password-123",
        }
        response = APIClient().post("/api/auth/register-college/", payload, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("mobile", str(response.data))
