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
      resolved: true,
    });
  });
});
