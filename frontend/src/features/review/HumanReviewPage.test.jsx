import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HumanReviewPage from "./HumanReviewPage.jsx";
import { analysisFixture } from "../../test/analysisFixture.js";

describe("HumanReviewPage guidance", () => {
  it("links reviewers back to evidence and explains what confirmation means", () => {
    const onOpenAnalysis = vi.fn();
    render(
      <HumanReviewPage
        analysis={analysisFixture}
        brief={{
          projectName: "Fixture project",
          client: "",
          objective: "Fixture objective.",
          audience: "",
          scope: "",
          experience: "",
          timeline: "",
          openItems: "Fixture: target launch date.",
        }}
        checklist={{
          requirements: false,
          brief: false,
          deliverables: false,
          questions: false,
        }}
        clarificationAnswers={[]}
        deliverables={[]}
        questions={[
          {
            id: "fixture-open",
            question: "Fixture: which launch date is confirmed?",
            answer: "",
            historyOnly: false,
            evidence: [{ phrase: "before summer" }],
          },
        ]}
        onChecklistChange={vi.fn()}
        onConfirm={vi.fn()}
        onEditBrief={vi.fn()}
        onOpenAnalysis={onOpenAnalysis}
      />,
    );

    expect(
      screen.getByText(/AI-generated findings need human review/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Review source evidence" }));
    expect(onOpenAnalysis).toHaveBeenCalledOnce();
    expect(
      screen.getByText(/confirmation does not mean the client has approved them/),
    ).toBeTruthy();
    expect(screen.getByText("Unanswered clarifications")).toBeTruthy();
    expect(
      screen.getByText(/Source evidence: “before summer”/),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm brief" }).disabled).toBe(
      true,
    );
  });
});
