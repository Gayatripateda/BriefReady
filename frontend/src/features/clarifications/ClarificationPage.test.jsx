import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ClarificationPage from "./ClarificationPage.jsx";

describe("ClarificationPage priority details", () => {
  it("shows assessed priority, explanation, impacts, and dependency", () => {
    render(
      <ClarificationPage
        analysisResult={{}}
        analysisState={{ status: "success" }}
        onAnswerChange={() => {}}
        onReanalyze={() => {}}
        onToggleQuestion={() => {}}
        questions={[
          {
            id: "question-1",
            question: "Which billing option should be supported?",
            context: "Payment model is undecided.",
            answer: "",
            priority: "High",
            priorityExplanation:
              "It blocks cost estimation and payment implementation.",
            impactAreas: ["cost", "implementation"],
            dependsOn: ["question-2"],
            evidence: [],
            resolved: false,
          },
          {
            id: "question-2",
            question: "Will courses be free or paid?",
            context: "This affects billing decisions.",
            answer: "",
            priority: "Medium",
            priorityExplanation: "It affects course access scope.",
            impactAreas: ["scope"],
            dependsOn: [],
            evidence: [],
            resolved: false,
          },
        ]}
      />,
    );

    expect(screen.getByText("High priority")).toBeTruthy();
    expect(
      screen.getByText("It blocks cost estimation and payment implementation."),
    ).toBeTruthy();
    expect(screen.getByText("Impact areas: cost, implementation")).toBeTruthy();
    expect(
      screen.getByText("Depends on: Will courses be free or paid?"),
    ).toBeTruthy();
  });
});
