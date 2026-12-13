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
                "evidence": [{"phrase": "public website"}],
            }
        ],
        extracted_requirements=[
            {
                "id": "provider-id-is-replaced",
                "text": "The client needs a public website.",
                "kind": "stated",
                "evidence": [{"phrase": "public website"}],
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

        self.assertEqual(response.stated, expected.stated)
        self.assertEqual(response.unclear, expected.unclear)
        self.assertEqual(
            response.to_be_confirmed,
            expected.to_be_confirmed,
        )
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
                "extracted_requirements",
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
        self.assertIn(
            "extracted_requirements",
            response_schema["properties"],
        )
        self.assertEqual(
            response.extracted_requirements[0].evidence[0].phrase,
            "public website",
        )
        self.assertIn(
            "public website",
            "Build a public website.",
        )
        evidence = response.extracted_requirements[0].evidence[0]
        self.assertEqual(evidence.start, 8)
        self.assertEqual(evidence.end, 22)
        self.assertTrue(
            response.extracted_requirements[0].id.startswith("req-stated-")
        )
        self.assertEqual(
            response.clarification_questions[0].evidence[0].phrase,
            "public website",
        )
        self.assertEqual(
            response_schema["properties"]["extracted_requirements"]["items"][
                "properties"
            ]["kind"]["enum"],
            ["stated", "unclear", "to_be_confirmed"],
        )
        self.assertIn(
            "evidence",
            response_schema["properties"]["extracted_requirements"]["items"][
                "properties"
            ],
        )
        self.assertNotIn(
            "maxItems",
            response_schema["properties"]["extracted_requirements"],
        )
        self.assertNotIn(
            "maxLength",
            response_schema["properties"]["extracted_requirements"]["items"][
                "properties"
            ]["text"],
        )

    def test_requirement_ids_are_stable_across_repeated_analysis(self):
        provider = valid_analysis()
        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=provider.model_dump_json(),
        ):
            first = analyze_project_request("Build a public website.")
            second = analyze_project_request("Build a public website.")

        first_ids = [item.id for item in first.extracted_requirements]
        second_ids = [item.id for item in second.extracted_requirements]
        self.assertEqual(first_ids, second_ids)

    def test_round3_learning_platform_evidence_is_exact_and_supported(self):
        request_text = (
            "I need an online learning platform where students can watch courses "
            "and teachers can upload lessons."
        )
        provider_payload = {
            "stated": [
                "Students can watch courses.",
                "Teachers can upload lessons.",
                "The platform supports mobile apps.",
            ],
            "unclear": ["Course format is unclear."],
            "to_be_confirmed": ["Target launch date."],
            "project_brief": {
                "project_name": "Online learning platform",
                "client_name": None,
                "objective": "Provide an online learning platform.",
                "target_audience": "Students and teachers",
                "scope": [
                    "Students can watch courses.",
                    "Teachers can upload lessons.",
                ],
                "experience": None,
                "timeline": None,
                "open_items": ["Target launch date."],
            },
            "deliverables": ["Online course website"],
            "clarification_questions": [
                {
                    "question": "What course formats are expected?",
                    "reason": "The request does not specify course formats.",
                    "evidence": [
                        {"phrase": "students can watch courses"},
                    ],
                }
            ],
            "extracted_requirements": [
                {
                    "text": "Students can watch courses.",
                    "kind": "stated",
                    "evidence": [{"phrase": "students can watch courses"}],
                },
                {
                    "text": "Teachers can upload lessons.",
                    "kind": "stated",
                    "evidence": [{"phrase": "teachers can upload lessons"}],
                },
                {
                    "text": "The platform supports mobile apps.",
                    "kind": "stated",
                    "evidence": [{"phrase": "native mobile applications"}],
                },
            ],
        }

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(provider_payload),
        ):
            response = analyze_project_request(request_text)

        student = next(
            item
            for item in response.extracted_requirements
            if item.text == "Students can watch courses."
        )
        teacher = next(
            item
            for item in response.extracted_requirements
            if item.text == "Teachers can upload lessons."
        )
        unsupported = next(
            item
            for item in response.extracted_requirements
            if item.text == "The platform supports mobile apps."
        )

        self.assertTrue(student.id.startswith("req-stated-"))
        self.assertTrue(teacher.id.startswith("req-stated-"))
        self.assertEqual(
            student.evidence[0].phrase,
            "students can watch courses",
        )
        self.assertEqual(
            request_text[
                student.evidence[0].start:student.evidence[0].end
            ],
            "students can watch courses",
        )
        self.assertEqual(
            teacher.evidence[0].phrase,
            "teachers can upload lessons",
        )
        self.assertEqual(unsupported.kind, "unclear")
        self.assertEqual(unsupported.evidence, [])
        self.assertNotIn(
            "The platform supports mobile apps.",
            response.stated,
        )
        self.assertIn(
            "The platform supports mobile apps.",
            response.unclear,
        )
        self.assertEqual(
            response.clarification_questions[0].evidence[0].phrase,
            "students can watch courses",
        )

    def test_prioritizes_impact_and_raises_shared_prerequisites(self):
        response_data = valid_analysis().model_dump()
        response_data["clarification_questions"] = [
            {
                "question": "Which billing option should be supported?",
                "reason": "Billing choice affects costs and implementation.",
                "priority": "Medium",
                "priority_explanation": "It changes payment scope and integration work.",
                "impact_areas": ["cost", "implementation"],
                "depends_on": [],
                "evidence": [],
            },
            {
                "question": "Which subscription tiers are needed?",
                "reason": "Plans affect what students can access.",
                "priority": "Medium",
                "priority_explanation": "It changes the product scope.",
                "impact_areas": ["scope"],
                "depends_on": ["Which billing option should be supported?"],
                "evidence": [],
            },
            {
                "question": "Should billing be monthly or annual?",
                "reason": "Billing cadence affects recurring charges.",
                "priority": "Low",
                "priority_explanation": "This can be decided after core launch scope.",
                "impact_areas": ["cost"],
                "depends_on": ["Which billing option should be supported?"],
                "evidence": [],
            },
        ]

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(response_data),
        ):
            response = analyze_project_request("Build a public website.")

        billing, tiers, cadence = response.clarification_questions
        self.assertEqual(billing.priority, "High")
        self.assertIn("prerequisite for 2 other decision(s)", billing.priority_explanation)
        self.assertEqual(tiers.priority, "Medium")
        self.assertEqual(cadence.priority, "Low")
        self.assertEqual(tiers.impact_areas, ["scope"])
        self.assertEqual(tiers.depends_on, [billing.id])

    def test_missing_or_inaccurate_evidence_demotes_stated_requirement(self):
        provider = valid_analysis()
        payload = provider.model_dump()
        payload["stated"] = ["The client confirmed enterprise hosting."]
        payload["extracted_requirements"] = [
            {
                "text": "The client confirmed enterprise hosting.",
                "kind": "stated",
                "evidence": [{"phrase": "enterprise hosting"}],
            }
        ]

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(payload),
        ):
            response = analyze_project_request("Build a public website.")

        self.assertEqual(response.stated, [])
        self.assertIn(
            "The client confirmed enterprise hosting.",
            response.unclear,
        )
        self.assertEqual(
            response.extracted_requirements[0].kind,
            "unclear",
        )
        self.assertEqual(
            response.extracted_requirements[0].evidence,
            [],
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
