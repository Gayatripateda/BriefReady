import { describe, expect, it } from "vitest";
import { mapAnalysisToWorkspace } from "./analysisMapping.js";
import { analysisFixture } from "../test/analysisFixture.js";

function createWorkspace(overrides = {}) {
  return {
    requestText: "Fixture: a bookstore website.",
    brief: {},
    deliverables: [],
    questions: [],
    analysis: null,
    ...overrides,
  };
}

describe("mapAnalysisToWorkspace", () => {
  it("maps response fields and initializes new checklist and question state", () => {
    const workspace = mapAnalysisToWorkspace(
      analysisFixture,
      createWorkspace(),
    );

    expect(workspace.analysis).toEqual(analysisFixture);
    expect(workspace.brief).toEqual({
      projectName: "Fixture bookstore website",
      client: "",
      objective: "Fixture: create a compact bookstore website.",
      audience: "Fixture: local bookstore customers.",
      scope: "Fixture: responsive bookstore website",
      experience: "",
      timeline: "",
      openItems: "Fixture: target launch date",
    });
    expect(workspace.deliverables).toHaveLength(1);
    expect(workspace.deliverables[0]).toMatchObject({
      text: "Fixture: responsive bookstore website",
      checked: false,
    });
    expect(workspace.deliverables[0].id).toMatch(/^deliverable-1-/);
    expect(workspace.questions).toHaveLength(1);
    expect(workspace.questions[0]).toMatchObject({
      question: "Fixture: when should the bookstore website launch?",
      context: "Fixture: the request does not include a launch date.",
      priority: null,
      resolved: false,
      evidence: analysisFixture.clarification_questions[0].evidence,
    });
    expect(workspace.questions[0].id).toMatch(/^question-1-/);
  });

  it("preserves checked and resolved state when the same result is analyzed again", () => {
    const previousQuestion = analysisFixture.clarification_questions[0];
    const workspace = mapAnalysisToWorkspace(
      analysisFixture,
      createWorkspace({
        analysis: analysisFixture,
        deliverables: [
          {
            id: "saved-deliverable",
            text: analysisFixture.deliverables[0],
            checked: true,
          },
        ],
        questions: [
          {
            id: "saved-question",
            question: previousQuestion.question,
            context: previousQuestion.reason,
            answer: "Fixture: the client confirmed the launch month.",
            priority: null,
            priorityExplanation: "",
            impactAreas: [],
            dependsOn: [],
            resolved: true,
          },
        ],
      }),
    );

    expect(workspace.deliverables[0]).toEqual({
      id: "saved-deliverable",
      text: analysisFixture.deliverables[0],
      checked: true,
    });
    expect(workspace.questions[0]).toEqual({
      id: "saved-question",
      question: previousQuestion.question,
      context: previousQuestion.reason,
      answer: "Fixture: the client confirmed the launch month.",
      priority: null,
      priorityExplanation: "",
      impactAreas: [],
      dependsOn: [],
      resolved: true,
      evidence: previousQuestion.evidence,
      historyOnly: false,
    });
  });

  it("preserves evidence after answers and reanalysis for unchanged questions", () => {
    const learningAnalysis = {
      ...analysisFixture,
      extracted_requirements: [
        {
          id: "req-stated-learning",
          text: "Students can watch courses.",
          kind: "stated",
          evidence: [
            {
              phrase: "students can watch courses",
              start: 43,
              end: 70,
            },
          ],
        },
      ],
      clarification_questions: [
        {
          question: "What course formats are expected?",
          reason: "The request does not specify course formats.",
          evidence: [
            {
              phrase: "students can watch courses",
              start: 43,
              end: 70,
            },
          ],
        },
      ],
    };
    const previous = mapAnalysisToWorkspace(
      learningAnalysis,
      createWorkspace(),
    );
    previous.questions[0].answer = "Video and downloadable lessons.";
    previous.questions[0].resolved = true;

    const reanalyzed = mapAnalysisToWorkspace(
      {
        ...learningAnalysis,
        clarification_questions: [
          {
            ...learningAnalysis.clarification_questions[0],
            evidence: [],
          },
        ],
      },
      previous,
    );

    expect(reanalyzed.questions[0]).toMatchObject({
      answer: "Video and downloadable lessons.",
      resolved: true,
      evidence: [
        {
          phrase: "students can watch courses",
          start: 43,
          end: 70,
        },
      ],
    });
  });

  it("preserves answered history, suppresses repeats, and adds a relevant follow-up", () => {
    const first = {
      ...analysisFixture,
      clarification_questions: [
        {
          ...analysisFixture.clarification_questions[0],
          id: "question-launch",
          priority: "High",
          priority_explanation: "Launch date drives delivery commitments.",
          impact_areas: ["timeline"],
          depends_on: [],
        },
      ],
    };
    const workspace = mapAnalysisToWorkspace(first, createWorkspace());
    workspace.questions[0].answer = "Launch before September.";
    workspace.questions[0].resolved = true;
    workspace.clarificationAnswers = [
      {
        question: workspace.questions[0].question,
        context: workspace.questions[0].context,
        answer: workspace.questions[0].answer,
        evidence: workspace.questions[0].evidence,
      },
    ];

    const reanalyzed = mapAnalysisToWorkspace(
      {
        ...first,
        clarification_questions: [
          {
            ...first.clarification_questions[0],
            question:
              "fixture: WHEN should the bookstore website launch?",
          },
          {
            question: "Which course format should launch first?",
            reason: "The launch date is known; course format remains undecided.",
            id: "question-course-format",
            priority: "Medium",
            priority_explanation: "It determines the first release scope.",
            impact_areas: ["scope", "timeline"],
            depends_on: [],
            evidence: [],
          },
        ],
      },
      workspace,
    );

    expect(reanalyzed.questions).toHaveLength(2);
    expect(reanalyzed.questions[0]).toMatchObject({
      answer: "Launch before September.",
      resolved: true,
      priority: "High",
    });
    expect(reanalyzed.questions[1]).toMatchObject({
      question: "Which course format should launch first?",
      answer: "",
      priority: "Medium",
      impactAreas: ["scope", "timeline"],
    });
  });
});
