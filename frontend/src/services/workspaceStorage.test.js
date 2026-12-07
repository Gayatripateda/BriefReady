import { describe, expect, it } from "vitest";
import { analysisFixture } from "../test/analysisFixture.js";
import { readWorkspace, saveWorkspace } from "./workspaceStorage.js";

describe("workspace localStorage persistence", () => {
  it("restores request, edited brief, checklist, questions, and validated analysis", () => {
    const workspace = {
      requestText: "Fixture: saved bookstore request.",
      brief: {
        projectName: "Edited fixture brief",
        client: "",
        objective: "Fixture: edited objective.",
        audience: "",
        scope: "Fixture: edited scope.",
        experience: "",
        timeline: "",
        openItems: "Fixture: launch date.",
      },
      deliverables: [
        {
          id: "fixture-deliverable",
          text: analysisFixture.deliverables[0],
          checked: true,
        },
      ],
      questions: [
        {
          id: "fixture-question",
          question: analysisFixture.clarification_questions[0].question,
          context: analysisFixture.clarification_questions[0].reason,
          answer: "Fixture: the client confirmed the launch month.",
          priority: null,
          resolved: true,
        },
      ],
      clarificationAnswers: [
        {
          question: analysisFixture.clarification_questions[0].question,
          context: analysisFixture.clarification_questions[0].reason,
          answer: "Fixture: the client confirmed the launch month.",
        },
      ],
      analysis: analysisFixture,
      savedBriefId: "fixture-saved-brief",
      reviewStatus: "confirmed",
      reviewChecklist: {
        requirements: true,
        brief: true,
        deliverables: true,
        questions: true,
      },
      confirmedAt: "2026-12-07T10:00:00.000Z",
    };

    saveWorkspace(workspace);

    expect(readWorkspace()).toEqual({
      workspace,
      error: "",
      warning: "",
    });
  });

  it("recovers from unreadable saved JSON with a warning instead of throwing", () => {
    window.localStorage.setItem("briefready-workspace-v1", "{invalid");

    const restored = readWorkspace();

    expect(restored.error).toBe("");
    expect(restored.warning).toMatch(/could not be read/i);
    expect(restored.workspace.analysis).toBeNull();
  });

  it("migrates answered questions from workspaces saved before answer history", () => {
    const workspace = {
      requestText: "Fixture: saved bookstore request.",
      questions: [
        {
          id: "fixture-question",
          question: analysisFixture.clarification_questions[0].question,
          context: analysisFixture.clarification_questions[0].reason,
          answer: "Fixture: the client confirmed the launch month.",
          priority: null,
          resolved: true,
        },
      ],
      analysis: analysisFixture,
    };
    window.localStorage.setItem(
      "briefready-workspace-v1",
      JSON.stringify({ ...workspace, version: 1 }),
    );

    expect(readWorkspace().workspace.clarificationAnswers).toEqual([
      {
        question: analysisFixture.clarification_questions[0].question,
        context: analysisFixture.clarification_questions[0].reason,
        answer: "Fixture: the client confirmed the launch month.",
      },
    ]);
  });
});
