import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConfirmedBriefPage from "./ConfirmedBriefPage.jsx";

const brief = {
  projectName: "Fixture project",
  client: "",
  objective: "Fixture objective.",
  audience: "",
  scope: "",
  experience: "",
  timeline: "",
  openItems: "",
};

describe("ConfirmedBriefPage next actions", () => {
  it.each([
    [false, "Saved in this browser."],
    [true, "Saved to your account."],
  ])("shows where a confirmed project is saved (account: %s)", (isAccountProject, location) => {
    const onManageProjects = vi.fn();
    render(
      <ConfirmedBriefPage
        analysis={{ stated: [], unclear: [], to_be_confirmed: [] }}
        brief={brief}
        clarificationAnswers={[]}
        deliverables={[]}
        isAccountProject={isAccountProject}
        onEdit={vi.fn()}
        onManageProjects={onManageProjects}
        reviewStatus="confirmed"
      />,
    );

    expect(screen.getByText(new RegExp(location))).toBeTruthy();
    expect(screen.getByText(/Client approval is separate/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Manage saved projects" }),
    );
    expect(onManageProjects).toHaveBeenCalledOnce();
  });
});
