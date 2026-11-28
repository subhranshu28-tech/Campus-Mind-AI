import json
import os
from unittest.mock import patch
from urllib.error import HTTPError

from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import College, User

from . import ai_views


class _FakeResponse:
    def __init__(self, payload):
        self._body = json.dumps(payload).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *exc_info):
        return False

    def read(self):
        return self._body


def _completion(content):
    return _FakeResponse({"choices": [{"message": {"role": "assistant", "content": content}}]})


class CampusAIChatTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        college = College.objects.create(name="AI College", code="AIC", slug="ai-college")
        cls.user = User.objects.create_user(
            "ai-user", "ai@x.io", "Demo-pass-123", role="college_admin", college=college
        )

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def _post(self, message="Explain a timetable clash"):
        return self.client.post("/api/ai/chat/", {"message": message}, format="json")

    def test_uses_keyless_provider_when_no_api_key_is_configured(self):
        with patch.dict(os.environ, {"AI_API_KEY": "", "AI_KEYLESS_FALLBACK": "1"}):
            with patch.object(ai_views, "urlopen", return_value=_completion("Use the solver.")) as fake:
                response = self._post()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["answer"], "Use the solver.")
        self.assertEqual(response.data["model"], ai_views.KEYLESS_MODEL)
        request = fake.call_args.args[0]
        self.assertEqual(request.full_url, ai_views.KEYLESS_URL)
        self.assertIsNone(request.get_header("Authorization"))

    def test_configured_key_is_preferred(self):
        with patch.dict(
            os.environ,
            {"AI_API_KEY": "sk-test", "AI_BASE_URL": "https://llm.example/v1", "AI_MODEL": "tiny"},
        ):
            with patch.object(ai_views, "urlopen", return_value=_completion("Hello")) as fake:
                response = self._post()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["model"], "tiny")
        request = fake.call_args.args[0]
        self.assertEqual(request.full_url, "https://llm.example/v1/chat/completions")
        self.assertEqual(request.get_header("Authorization"), "Bearer sk-test")

    def test_falls_back_when_the_primary_provider_fails(self):
        primary_error = HTTPError("https://llm.example/v1/chat/completions", 500, "boom", {}, None)
        with patch.dict(os.environ, {"AI_API_KEY": "sk-test"}):
            with patch.object(
                ai_views, "urlopen", side_effect=[primary_error, _completion("Fallback answer")]
            ) as fake:
                response = self._post()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["answer"], "Fallback answer")
        self.assertEqual(fake.call_count, 2)
        self.assertEqual(fake.call_args.args[0].full_url, ai_views.KEYLESS_URL)

    def test_reports_unavailable_when_every_provider_fails(self):
        with patch.dict(os.environ, {"AI_API_KEY": "sk-test"}):
            with patch.object(
                ai_views,
                "urlopen",
                side_effect=HTTPError("https://x", 500, "boom", {}, None),
            ):
                response = self._post()

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data["detail"], "The AI service is temporarily unavailable.")

    def test_disabling_the_fallback_restores_the_configuration_error(self):
        with patch.dict(os.environ, {"AI_API_KEY": "", "AI_KEYLESS_FALLBACK": "0"}):
            with patch.object(ai_views, "urlopen") as fake:
                response = self._post()

        self.assertEqual(response.status_code, 503)
        self.assertIn("AI_API_KEY", response.data["detail"])
        fake.assert_not_called()

    def test_requires_authentication(self):
        client = APIClient()
        response = client.post("/api/ai/chat/", {"message": "hi"}, format="json")
        self.assertIn(response.status_code, (401, 403))

    def test_rejects_blank_messages(self):
        response = self._post(message="   ")
        self.assertEqual(response.status_code, 400)
