import { describe, expect, it } from "vitest";
import { reassessClarificationPriorities } from "./clarificationPrioritization.js";

describe("reassessClarificationPriorities", () => {
  it("assigns High, Medium, and Low from impact and unresolved dependencies", () => {
    const result = reassessClarificationPriorities([
      {
        id: "high",
        impactAreas: ["scope", "cost", "timeline"],
        dependsOn: [],
      },
      {
        id: "medium",
        impactAreas: ["scope", "implementation"],
        dependsOn: [],
      },
      {
        id: "low",
        impactAreas: ["implementation"],
        dependsOn: [],
      },
    ]);

    expect(result.map((question) => question.priority)).toEqual([
      "High",
      "Medium",
      "Low",
    ]);
  });

  it("updates explanations and lowers dependency weight after its answer", () => {
    const questions = [
      {
        id: "prerequisite",
        question: "What is the target launch date?",
        answer: "",
        resolved: false,
        impactAreas: ["timeline"],
        dependsOn: [],
      },
      {
        id: "dependent",
        question: "Which features belong in the first release?",
        answer: "",
        resolved: false,
        impactAreas: ["scope"],
        dependsOn: ["prerequisite"],
      },
    ];

    const before = reassessClarificationPriorities(questions);
    expect(before[1].priority).toBe("Medium");
    expect(before[1].priorityExplanation).toContain("depends on 1");

    const after = reassessClarificationPriorities([
      { ...questions[0], answer: "By September.", resolved: true },
      questions[1],
    ]);
    expect(after[1].priority).toBe("Low");
    expect(after[1].priorityExplanation).not.toContain("depends on");
    expect(after[0].priority).toBeUndefined();
  });
});
