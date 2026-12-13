import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProjectBriefPage from "./ProjectBriefPage.jsx";

describe("ProjectBriefPage workflow guidance", () => {
  it("explains the draft status and opens human review as the next step", () => {
    const onOpenReview = vi.fn();
    render(
      <ProjectBriefPage
        analysisResult={{ stated: [] }}
        brief={{
          projectName: "Fixture project",
          client: "",
          objective: "Fixture objective.",
          audience: "",
          scope: "",
          experience: "",
          timeline: "",
          openItems: "",
        }}
        deliverables={[]}
        isExample={false}
        onBriefChange={vi.fn()}
        onOpenReview={onOpenReview}
        onSave={vi.fn()}
        onSaveBrief={vi.fn()}
        onToggleDeliverable={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/The analysis and suggested brief are AI-generated/),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to human review" }),
    );
    expect(onOpenReview).toHaveBeenCalledOnce();
  });
});
