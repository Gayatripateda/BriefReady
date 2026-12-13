export const analysisFixture = {
  stated: ["Fixture: the client requests a compact bookstore website."],
  unclear: ["Fixture: the online ordering process needs clarification."],
  to_be_confirmed: ["Fixture: a target launch date was not provided."],
  project_brief: {
    project_name: "Fixture bookstore website",
    client_name: null,
    objective: "Fixture: create a compact bookstore website.",
    target_audience: "Fixture: local bookstore customers.",
    scope: ["Fixture: responsive bookstore website"],
    experience: null,
    timeline: null,
    open_items: ["Fixture: target launch date"],
  },
  deliverables: ["Fixture: responsive bookstore website"],
  clarification_questions: [
    {
      question: "Fixture: when should the bookstore website launch?",
      reason: "Fixture: the request does not include a launch date.",
      evidence: [
        {
          phrase: "Fixture: create a bookstore website.",
          start: 0,
          end: 38,
        },
      ],
    },
  ],
  extracted_requirements: [
    {
      id: "req-stated-fixture1",
      text: "Fixture: the client requests a compact bookstore website.",
      kind: "stated",
      evidence: [
        {
          phrase: "Fixture: create a bookstore website.",
          start: 0,
          end: 38,
        },
      ],
    },
  ],
};
