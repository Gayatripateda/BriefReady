import { describe, expect, it } from "vitest";
import {
  readSavedBriefs,
  removeSavedBrief,
  saveBriefSnapshot,
} from "./savedBriefsStorage.js";

function createDraftWorkspace() {
  return {
    requestText: "A local draft request.",
    brief: {
      projectName: "Local draft",
      client: "",
      objective: "Create a draft project plan.",
      audience: "",
      scope: "",
      experience: "",
      timeline: "",
      openItems: "",
    },
    deliverables: [
      { id: "local-item", text: "Review the draft", checked: false },
    ],
    questions: [],
    clarificationAnswers: [],
    analysis: null,
    savedBriefId: "",
    reviewStatus: "draft",
    reviewChecklist: {
      requirements: false,
      brief: false,
      deliverables: false,
      questions: false,
    },
    confirmedAt: null,
  };
}

describe("saved briefs browser storage", () => {
  it("saves, updates, restores, and removes a draft without an AI result", () => {
    const workspace = createDraftWorkspace();
    const created = saveBriefSnapshot(workspace);

    expect(created.briefs).toHaveLength(1);
    expect(created.briefs[0].workspace.analysis).toBeNull();
    expect(created.briefs[0].workspace.clarificationAnswers).toEqual([]);
    expect(readSavedBriefs().briefs).toEqual(created.briefs);

    const updated = saveBriefSnapshot({
      ...workspace,
      savedBriefId: created.id,
      brief: { ...workspace.brief, objective: "Edited local draft." },
    });

    expect(updated.briefs).toHaveLength(1);
    expect(updated.briefs[0].workspace.brief.objective).toBe(
      "Edited local draft.",
    );
    expect(removeSavedBrief(created.id)).toEqual([]);
    expect(readSavedBriefs().briefs).toEqual([]);
  });

  it("does not overwrite unreadable saved data", () => {
    window.localStorage.setItem(
      "briefready-saved-briefs-v1",
      "{invalid",
    );

    expect(() => saveBriefSnapshot(createDraftWorkspace())).toThrow(
      /could not be read/i,
    );
    expect(window.localStorage.getItem("briefready-saved-briefs-v1")).toBe(
      "{invalid",
    );
  });

  it("restores client answers from older saved brief question data", () => {
    const workspace = createDraftWorkspace();
    workspace.questions = [
      {
        id: "old-question",
        question: "When will the project launch?",
        context: "The request does not include a launch date.",
        answer: "In September.",
        priority: null,
        resolved: true,
      },
    ];
    delete workspace.clarificationAnswers;
    window.localStorage.setItem(
      "briefready-saved-briefs-v1",
      JSON.stringify({
        version: 1,
        briefs: [
          {
            id: "legacy-brief",
            title: workspace.brief.projectName,
            updatedAt: "2026-12-07T10:00:00.000Z",
            workspace,
          },
        ],
      }),
    );

    expect(readSavedBriefs().briefs[0].workspace.clarificationAnswers).toEqual([
      {
        question: "When will the project launch?",
        context: "The request does not include a launch date.",
        answer: "In September.",
      },
    ]);
  });
});
