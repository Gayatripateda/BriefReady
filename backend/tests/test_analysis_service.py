import json
import unittest
from unittest.mock import patch

from app.schemas import AnalysisResponse
from app.services.ai_service import AIServiceError, generate_structured_reply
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


LEARN_SPHERE_REQUEST = """We want to build an online learning platform called LearnSphere for students and independent instructors.

The platform should allow students to discover courses, register, enrol, access lessons, track their progress, and receive completion certificates.

Instructors should be able to create courses, upload learning materials, organise lessons, and monitor student progress.

We want the platform to support video lessons, downloadable resources, quizzes, and assignments. Students should be able to ask questions and interact with instructors.

We initially expect around 2,000 registered students and approximately 100 instructors, but we want the system to support growth.

The platform should work on desktop and mobile devices. We are considering a mobile application in the future, but we are not sure whether it should be included in the first release.

Students may access some courses for free, while others will require payment. We want to support online payments, but we have not finalised the payment provider, pricing model, refund rules, or subscription requirements.

Instructors should have dashboards showing enrolments, course performance, and student progress. Students should have personal dashboards showing enrolled courses, completed lessons, pending assignments, and certificates.

We want administrators to manage users, courses, payments, reported content, and platform activity.

We also need secure login, role-based access, and protection of student information.

We would like email notifications for enrolments, assignments, course updates, and important announcements. We may consider SMS or push notifications later.

The first version should be ready within approximately four months. We have not finalised the budget or exact launch date.

We want a clean, modern, easy-to-use interface. We have not yet prepared detailed designs or branding guidelines.

Please help us turn this idea into a clear, realistic, implementation-ready project brief."""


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
            json.dumps("Build a public website."),
            generate_reply.call_args.args[0],
        )
        self.assertNotIn("$defs", generate_reply.call_args.args[0])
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

    def test_learnsphere_request_preserves_many_evidenced_requirements(self):
        source_phrases = [
            "discover courses",
            "register",
            "enrol",
            "access lessons",
            "track their progress",
            "receive completion certificates",
            "create courses",
            "upload learning materials",
            "organise lessons",
            "monitor student progress",
            "video lessons",
            "downloadable resources",
            "quizzes",
            "assignments",
            "ask questions and interact with instructors",
            "around 2,000 registered students",
            "approximately 100 instructors",
            "desktop and mobile devices",
            "online payments",
            "protection of student information",
            "email notifications for enrolments, assignments, course updates, and important announcements",
            "four months",
        ]
        requirements = [
            {
                "text": f"The platform supports {phrase}.",
                "kind": "stated",
                "evidence": [{"phrase": phrase}],
            }
            for phrase in source_phrases
        ]
        payload = valid_analysis().model_dump()
        payload.update(
            {
                "stated": [item["text"] for item in requirements],
                "unclear": [
                    "Whether a mobile application belongs in the first release."
                ],
                "to_be_confirmed": [
                    "Payment provider, pricing, refunds, and subscriptions.",
                    "Budget and exact launch date.",
                ],
                "project_brief": {
                    **payload["project_brief"],
                    "project_name": "LearnSphere",
                    "objective": "Build an online learning platform.",
                    "target_audience": "Students and independent instructors",
                    "scope": ["Course access", "Instructor dashboards", "Payments"],
                    "open_items": [
                        "Payment provider",
                        "Pricing and refund rules",
                        "First-release mobile application scope",
                    ],
                },
                "deliverables": [
                    "Student learning experience",
                    "Instructor course management",
                    "Administration and payments",
                ],
                "clarification_questions": [
                    {
                        "question": "Should a mobile application be included in the first release?",
                        "reason": "The request says mobile is being considered, but its release scope is undecided.",
                        "evidence": [{"phrase": "mobile application in the future"}],
                        "priority": "High",
                        "priority_explanation": "This affects initial platform scope.",
                        "impact_areas": ["scope", "implementation"],
                        "depends_on": [],
                    },
                    {
                        "question": "Which payment provider and pricing rules should be supported?",
                        "reason": "Provider, pricing, refund, and subscription decisions are open.",
                        "evidence": [{"phrase": "online payments"}],
                        "priority": "High",
                        "priority_explanation": "Payment decisions affect costs and implementation.",
                        "impact_areas": ["scope", "cost", "implementation"],
                        "depends_on": [],
                    },
                ],
                "extracted_requirements": requirements,
            }
        )

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(payload),
        ):
            response = analyze_project_request(LEARN_SPHERE_REQUEST)

        self.assertEqual(len(response.extracted_requirements), len(source_phrases))
        self.assertEqual(len(response.clarification_questions), 2)
        self.assertTrue(
            any("payment provider" in item.lower() for item in response.to_be_confirmed)
        )
        for requirement in response.extracted_requirements:
            evidence = requirement.evidence[0]
            self.assertEqual(
                LEARN_SPHERE_REQUEST[evidence.start:evidence.end],
                evidence.phrase,
            )
            self.assertTrue(requirement.id.startswith("req-stated-"))

    def test_long_request_with_thirty_requirements_keeps_exact_offsets(self):
        source_phrases = [
            f"The platform must support capability {index:02d} for student cohort 2026."
            for index in range(1, 31)
        ]
        request_text = "\n".join(source_phrases)
        self.assertLessEqual(len(request_text), 4000)
        payload = valid_analysis().model_dump()
        payload.update(
            {
                "stated": source_phrases,
                "unclear": [],
                "to_be_confirmed": [],
                "deliverables": source_phrases,
                "clarification_questions": [],
                "extracted_requirements": [
                    {
                        "text": phrase,
                        "kind": "stated",
                        "evidence": [{"phrase": phrase}],
                    }
                    for phrase in source_phrases
                ],
            }
        )

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(payload),
        ):
            response = analyze_project_request(request_text)

        self.assertEqual(len(response.extracted_requirements), 30)
        for phrase, requirement in zip(
            source_phrases,
            response.extracted_requirements,
        ):
            evidence = requirement.evidence[0]
            self.assertEqual(evidence.phrase, phrase)
            self.assertEqual(request_text[evidence.start:evidence.end], phrase)

    def test_conflicting_details_remain_unclear_and_unconfirmed(self):
        request_text = (
            "The learning platform is intended for children. "
            "The platform must only be available to adults."
        )
        payload = valid_analysis().model_dump()
        payload.update(
            {
                "stated": [],
                "unclear": [
                    "The intended age group is conflicting and needs clarification."
                ],
                "to_be_confirmed": ["Confirm the permitted student age group."],
                "project_brief": {
                    **payload["project_brief"],
                    "target_audience": None,
                    "open_items": ["Permitted student age group"],
                },
                "clarification_questions": [
                    {
                        "question": "Which age group should the platform serve?",
                        "reason": "The request gives conflicting audience details.",
                        "evidence": [
                            {"phrase": "intended for children"},
                            {"phrase": "only be available to adults"},
                        ],
                    }
                ],
                "extracted_requirements": [
                    {
                        "text": "The target age group is unresolved.",
                        "kind": "unclear",
                        "evidence": [],
                    }
                ],
            }
        )

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(payload),
        ):
            response = analyze_project_request(request_text)

        self.assertEqual(response.stated, [])
        self.assertIn(
            "The intended age group is conflicting and needs clarification.",
            response.unclear,
        )
        self.assertIn(
            "Confirm the permitted student age group.",
            response.to_be_confirmed,
        )
        self.assertIsNone(response.project_brief.target_audience)
        for question in response.clarification_questions:
            for evidence in question.evidence:
                self.assertEqual(
                    request_text[evidence.start:evidence.end],
                    evidence.phrase,
                )

    def test_reanalysis_answers_are_context_but_never_source_evidence(self):
        request_text = "Build a public website."
        clarification_context = (
            "Question: Which hosting tier is required?\n"
            "Client answer: Use enterprise hosting."
        )
        payload = valid_analysis().model_dump()
        payload["stated"] = ["The client selected enterprise hosting."]
        payload["extracted_requirements"] = [
            {
                "text": "The client selected enterprise hosting.",
                "kind": "stated",
                "evidence": [{"phrase": "enterprise hosting"}],
            }
        ]

        with patch(
            "app.services.analysis_service.generate_structured_reply",
            return_value=json.dumps(payload),
        ) as generate_reply:
            response = analyze_project_request(
                request_text,
                clarification_context,
            )

        prompt = generate_reply.call_args.args[0]
        self.assertIn(json.dumps(request_text), prompt)
        self.assertIn(json.dumps(clarification_context), prompt)
        self.assertEqual(response.stated, [])
        self.assertEqual(response.extracted_requirements[0].kind, "unclear")
        self.assertEqual(response.extracted_requirements[0].evidence, [])
        self.assertTrue(
            all(
                request_text[evidence.start:evidence.end] == evidence.phrase
                for question in response.clarification_questions
                for evidence in question.evidence
            )
        )

    def test_structured_analysis_uses_expanded_output_budget(self):
        with (
            patch("app.services.ai_service.get_ai_provider", return_value="gemini"),
            patch(
                "app.services.ai_service.generate_gemini_reply",
                return_value="{}",
            ) as generate_reply,
        ):
            generate_structured_reply(
                "Analyze this request.",
                system_instruction="Follow the schema.",
            )

        self.assertEqual(
            generate_reply.call_args.kwargs["max_output_tokens"],
            4096,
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
