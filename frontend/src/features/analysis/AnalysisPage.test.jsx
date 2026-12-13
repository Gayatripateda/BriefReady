import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AnalysisPage from "./AnalysisPage.jsx";
import { analysisFixture } from "../../test/analysisFixture.js";

function renderAnalysisPage(questions) {
  const onOpenBrief = vi.fn();
  const onOpenQuestions = vi.fn();
  render(
    <AnalysisPage
      analysisResult={analysisFixture}
      analysisState={{ status: "success" }}
      onAnalyze={vi.fn()}
      onClearRequest={vi.fn()}
      onLoadSample={vi.fn()}
      onOpenBrief={onOpenBrief}
      onOpenQuestions={onOpenQuestions}
      onRequestChange={vi.fn()}
      onResetAnalysis={vi.fn()}
      questions={questions}
      requestText="A fixture client request."
    />,
  );
  return { onOpenBrief, onOpenQuestions };
}

describe("AnalysisPage next-step guidance", () => {
  it("directs users to unanswered clarification questions first", () => {
    const question = {
      id: "fixture-question",
      question: "Fixture: when should it launch?",
      answer: "",
      historyOnly: false,
    };
    const { onOpenQuestions, onOpenBrief } = renderAnalysisPage([question]);

    fireEvent.click(
      screen.getByRole("button", {
        name: /Next, clarify unanswered questions/,
      }),
    );

    expect(onOpenQuestions).toHaveBeenCalledOnce();
    expect(onOpenBrief).not.toHaveBeenCalled();
  });

  it("directs users to the project brief when questions are answered or historical", () => {
    const questions = [
      {
        id: "answered-question",
        question: "Fixture: when should it launch?",
        answer: "Fixture: September.",
        historyOnly: false,
      },
      {
        id: "history-question",
        question: "Fixture: prior decision?",
        answer: "",
        historyOnly: true,
      },
    ];
    const { onOpenQuestions, onOpenBrief } = renderAnalysisPage(questions);

    fireEvent.click(
      screen.getByRole("button", { name: /Next, shape the project brief/ }),
    );

    expect(onOpenBrief).toHaveBeenCalledOnce();
    expect(onOpenQuestions).not.toHaveBeenCalled();
  });

  it("explains the analysis purpose and does not show a next step before results exist", () => {
    render(
      <AnalysisPage
        analysisResult={null}
        analysisState={{ status: "idle" }}
        onAnalyze={vi.fn()}
        onClearRequest={vi.fn()}
        onLoadSample={vi.fn()}
        onOpenBrief={vi.fn()}
        onOpenQuestions={vi.fn()}
        onRequestChange={vi.fn()}
        onResetAnalysis={vi.fn()}
        questions={[]}
        requestText="Fixture: original request."
      />,
    );

    expect(
      screen.getByText(/BriefReady will separate stated details from uncertainties/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Next,/ })).toBeNull();
  });
});
