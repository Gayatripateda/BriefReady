import { describe, expect, it } from "vitest";
import {
  markSavedBriefImported,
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

  it("records that a guest brief was imported without removing its local copy", () => {
    const saved = saveBriefSnapshot(createDraftWorkspace());

    const updated = markSavedBriefImported(saved.id, "account-project-id");

    expect(updated).toHaveLength(1);
    expect(updated[0].importedProjectId).toBe("account-project-id");
    expect(readSavedBriefs().briefs[0].workspace.brief.projectName).toBe(
      "Local draft",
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

  it("normalizes legacy workspace fields while retaining requirement evidence and priorities", () => {
    const workspace = createDraftWorkspace();
    workspace.analysis = {
      stated: [],
      unclear: [],
      to_be_confirmed: [],
      project_brief: {
        project_name: "Learning project",
        client_name: null,
        objective: "Teach online.",
        target_audience: null,
        scope: [],
        experience: null,
        timeline: null,
        open_items: [],
      },
      deliverables: [],
      clarification_questions: [],
      extracted_requirements: [
        {
          id: "req-stated-course",
          text: "Students can watch courses.",
          kind: "stated",
          evidence: [
            { phrase: "students can watch courses", start: 0, end: 27 },
          ],
        },
      ],
    };
    workspace.questions = [
      {
        id: "question-access",
        question: "Can anyone watch courses?",
        context: "The request does not define access.",
        answer: "Enrolled students only.",
        priority: "High",
        resolved: true,
        priorityExplanation: "Access affects implementation.",
        impactAreas: ["scope", "implementation"],
        dependsOn: [],
        evidence: [
          { phrase: "students can watch courses", start: 0, end: 27 },
        ],
      },
    ];
    workspace.clarificationAnswers = [
      {
        question: "Can anyone watch courses?",
        context: "The request does not define access.",
        answer: "Enrolled students only.",
        evidence: [
          { phrase: "students can watch courses", start: 0, end: 27 },
        ],
      },
    ];
    delete workspace.reviewChecklist;
    delete workspace.reviewStatus;
    delete workspace.confirmedAt;
    delete workspace.savedBriefId;

    const saved = saveBriefSnapshot(workspace);
    const restored = readSavedBriefs().briefs[0].workspace;

    expect(restored.analysis.extracted_requirements[0].evidence[0].phrase).toBe(
      "students can watch courses",
    );
    expect(restored.questions[0].priority).toBe("High");
    expect(restored.questions[0].priorityExplanation).toBe(
      "Access affects implementation.",
    );
    expect(restored.clarificationAnswers[0].answer).toBe(
      "Enrolled students only.",
    );
    expect(restored.reviewChecklist).toEqual({
      requirements: false,
      brief: false,
      deliverables: false,
      questions: false,
    });
    expect(restored.savedBriefId).toBe(saved.id);
  });
});
