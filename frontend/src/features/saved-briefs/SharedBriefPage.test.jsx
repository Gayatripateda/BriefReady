import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SharedBriefPage from "./SharedBriefPage.jsx";
import { getSharedBrief } from "../../services/projectsApi.js";

vi.mock("../../services/projectsApi.js", () => ({
  getSharedBrief: vi.fn(),
}));

describe("public shared brief page", () => {
  beforeEach(() => {
    getSharedBrief.mockReset();
  });

  it("renders a curated brief without private analysis or clarification details", async () => {
    getSharedBrief.mockResolvedValue({
      title: "Fixture project",
      updatedAt: "2026-12-10T10:00:00.000Z",
      brief: {
        projectName: "Fixture project",
        client: "Fixture client",
        objective: "Teach online.",
        audience: "Students",
        scope: "Watch courses",
        experience: "",
        timeline: "",
        openItems: "",
      },
      deliverables: [
        { id: "fixture-deliverable", text: "Course viewer", checked: false },
      ],
      reviewStatus: "confirmed",
    });

    render(<SharedBriefPage shareToken="fixture-share-token" />);

    expect(
      await screen.findByRole("heading", { name: "Fixture project" }),
    ).toBeTruthy();
    expect(screen.getByText("Teach online.")).toBeTruthy();
    expect(
      screen.getByRole("listitem").textContent,
    ).toContain("Course viewer");
    expect(
      screen.getByText(/Original request text, analysis evidence, clarification answers/),
    ).toBeTruthy();
    expect(screen.queryByText(/Client answer/)).toBeNull();
    expect(getSharedBrief).toHaveBeenCalledWith("fixture-share-token");
  });
});
