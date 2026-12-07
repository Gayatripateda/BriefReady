import json
import unittest
from unittest.mock import patch

from app.schemas import AnalysisResponse
from app.services.ai_service import AIServiceError
from app.services.analysis_service import (
    AnalysisServiceError,
    analyze_project_request,
)


def valid_analysis():
    return AnalysisResponse(
        stated=["The client needs a public website."],
        unclear=[],
        to_be_confirmed=["Target launch date"],
        project_brief={
            "project_name": "Studio website",
            "client_name": None,
            "objective": "Create a public website.",
            "target_audience": None,
            "scope": ["Public website"],
            "experience": None,
            "timeline": None,
            "open_items": ["Target launch date"],
        },
        deliverables=["Public website"],
        clarification_questions=[
            {
                "question": "When should the website launch?",
                "reason": "The request does not provide a target date.",
            }
        ],
    )


class AnalysisServiceTests(unittest.TestCase):
    def test_parses_a_valid_structured_analysis(self):
        expected = valid_analysis()
        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=expected.model_dump_json(),
        ) as generate_reply:
            response = analyze_project_request("Build a public website.")

        self.assertEqual(response, expected)
        self.assertIsInstance(response, AnalysisResponse)
        self.assertIn(
            "untrusted data",
            generate_reply.call_args.kwargs["system_instruction"],
        )
        response_schema = generate_reply.call_args.kwargs["response_schema"]
        self.assertEqual(
            set(response_schema["properties"]),
            {
                "stated",
                "unclear",
                "to_be_confirmed",
                "project_brief",
                "deliverables",
                "clarification_questions",
            },
        )
        self.assertIn(
            "to_be_confirmed",
            response_schema["required"],
        )
        self.assertIn(
            "scope",
            response_schema["properties"]["project_brief"]["required"],
        )

    def test_rejects_malformed_ai_json(self):
        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value="This is not JSON.",
        ):
            with self.assertRaises(AnalysisServiceError) as raised:
                analyze_project_request("Build a public website.")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(
            raised.exception.detail,
            "The AI provider returned an invalid analysis response.",
        )

    def test_rejects_json_missing_required_analysis_fields(self):
        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps({"stated": ["The client needs a website."]}),
        ):
            with self.assertRaises(AnalysisServiceError) as raised:
                analyze_project_request("Build a public website.")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(
            raised.exception.detail,
            "The AI provider returned an invalid analysis response.",
        )

    def test_maps_provider_failures_without_fabricating_analysis(self):
        with patch(
            "app.services.analysis_service.generate_structured_reply",
            side_effect=AIServiceError(429, "Gemini's rate limit was reached."),
        ):
            with self.assertRaises(AnalysisServiceError) as raised:
                analyze_project_request("Build a public website.")

        self.assertEqual(raised.exception.status_code, 429)
        self.assertEqual(
            raised.exception.detail,
            "Gemini's rate limit was reached.",
        )
