import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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

  it("provides direct navigation to updated analysis after reanalysis", () => {
    const onViewAnalysis = vi.fn();
    render(
      <ClarificationPage
        analysisResult={{}}
        analysisState={{ status: "success", mode: "reanalyze" }}
        onAnswerChange={vi.fn()}
        onReanalyze={vi.fn()}
        onToggleQuestion={vi.fn()}
        onViewAnalysis={onViewAnalysis}
        questions={[]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "View updated analysis" }),
    );

    expect(onViewAnalysis).toHaveBeenCalledOnce();
  });

  it("allows continuing to the project brief with unanswered questions", () => {
    const onOpenBrief = vi.fn();
    render(
      <ClarificationPage
        analysisResult={{}}
        analysisState={{ status: "idle" }}
        onAnswerChange={vi.fn()}
        onOpenBrief={onOpenBrief}
        onReanalyze={vi.fn()}
        onToggleQuestion={vi.fn()}
        onViewAnalysis={vi.fn()}
        questions={[
          {
            id: "unanswered",
            question: "Fixture: when should the project launch?",
            context: "Fixture: no timeline was provided.",
            answer: "",
            resolved: false,
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Continue to Project Brief/ }),
    );

    expect(onOpenBrief).toHaveBeenCalledOnce();
  });

  it("counts unanswered questions and states how answers are used", () => {
    render(
      <ClarificationPage
        analysisResult={{}}
        analysisState={{ status: "idle" }}
        onAnswerChange={vi.fn()}
        onReanalyze={vi.fn()}
        onToggleQuestion={vi.fn()}
        onViewAnalysis={vi.fn()}
        questions={[
          {
            id: "answered",
            question: "Fixture answered question?",
            context: "Fixture context.",
            answer: "Fixture answer.",
            priority: "High",
            resolved: true,
            evidence: [{ phrase: "exact source phrase" }],
          },
          {
            id: "unanswered",
            question: "Fixture unanswered question?",
            context: "Fixture context.",
            answer: "",
            priority: "Medium",
            resolved: false,
            evidence: [],
          },
        ]}
      />,
    );

    expect(screen.getByText("1 question needs an answer")).toBeTruthy();
    expect(screen.getByText(/original request together with your recorded client answers/)).toBeTruthy();
    expect(screen.getByText(/“exact source phrase”/)).toBeTruthy();
  });

  it("explains that prior answers and analysis remain available after reanalysis fails", () => {
    render(
      <ClarificationPage
        analysisResult={{}}
        analysisState={{
          status: "error",
          message: "Fixture: provider temporarily unavailable.",
        }}
        onAnswerChange={vi.fn()}
        onReanalyze={vi.fn()}
        onToggleQuestion={vi.fn()}
        onViewAnalysis={vi.fn()}
        questions={[]}
      />,
    );

    expect(
      screen.getByRole("alert").textContent,
    ).toContain("Your answers and previous analysis are still available.");
    expect(screen.getByRole("alert").textContent).toContain(
      "Fixture: provider temporarily unavailable.",
    );
  });
});
