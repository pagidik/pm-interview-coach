"""Contract tests for the optional localhost server. No network or API key needed."""
import json
import unittest
from unittest.mock import patch

import app


class CoachServerTests(unittest.TestCase):
    def setUp(self):
        self.client = app.app.test_client()

    def test_pages_and_assets(self):
        for url in ["/", *("/" + name for name in app.PUBLIC_FILES)]:
            with self.subTest(url=url), self.client.get(url) as response:
                self.assertEqual(response.status_code, 200)
                self.assertGreater(len(response.get_data()), 0)
        for name in ["app.py", "requirements.txt", "LICENSE"]:
            self.assertEqual(self.client.get("/" + name).status_code, 404)

    def test_question_ids_and_endpoint_structure(self):
        bank = self.client.get("/api/questions").get_json()
        self.assertEqual(len(bank), 5)
        expected = {f"{prefix}{n}" for prefix in ("ps", "ta", "bl", "sm") for n in range(1, 6)}
        expected.update(["cs1", "cs2", "cs3", "cs4"])
        items = [q for group in bank.values() for q in group]
        self.assertEqual(len(items), len(expected))
        self.assertEqual({q["id"] for q in items}, expected)
        for item in items:
            self.assertEqual(set(item), {"id", "question", "hint"})

    @patch("app.urlopen")
    def test_missing_input_never_calls_provider(self, network):
        for path, payload in [
            ("/api/feedback", {"answer": "   ", "api_key": "example"}),
            ("/api/feedback", {"answer": "draft"}),
            ("/api/generate_question", {}),
            ("/api/generate_question", {"role": []}),
        ]:
            self.assertEqual(self.client.post(path, json=payload).status_code, 400)
        network.assert_not_called()

    @patch("app.call_claude")
    def test_routes_use_only_supplied_examples(self, provider):
        provider.return_value = 'Make your opening more specific.'
        response = self.client.post("/api/feedback", json={
            "api_key": "example", "category": "Product Sense",
            "question": "What should a local library try?", "answer": "A lending trial."
        })
        self.assertEqual(response.get_json(), {"feedback": provider.return_value})
        self.assertIn("A lending trial.", provider.call_args.args[0])
        provider.return_value = '"Which reader would you interview?"'
        response = self.client.post("/api/generate_question", json={
            "api_key": "example", "role": "PM", "company": "Fictional Library"
        })
        self.assertEqual(response.get_json(), {"question": "Which reader would you interview?"})
        self.assertIn("Fictional Library", provider.call_args.args[0])
        self.assertNotIn("A lending trial.", provider.call_args.args[0])

    @patch("app.urlopen")
    def test_provider_request_and_failure(self, network):
        network.return_value.__enter__.return_value.read.return_value = b'{"content":[{"text":"OK"}]}'
        self.assertEqual(app.call_claude("A sample", "placeholder"), "OK")
        request = network.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.anthropic.com/v1/messages")
        payload = json.loads(request.data)
        self.assertEqual(payload["messages"], [{"role": "user", "content": "A sample"}])
        self.assertNotIn("placeholder", str(payload))
        network.side_effect = TimeoutError("personal text")
        response = self.client.post("/api/feedback", json={"api_key": "example", "answer": "draft"})
        self.assertEqual(response.status_code, 502)
        self.assertNotIn("personal text", response.get_data(as_text=True))
