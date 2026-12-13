import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SavedBriefsPage from "./SavedBriefsPage.jsx";

const workspace = {
  requestText: "Fixture source request.",
  brief: {
    projectName: "Fixture project",
    client: "",
    objective: "Fixture objective.",
    audience: "",
    scope: "",
    experience: "",
    timeline: "",
    openItems: "",
  },
  deliverables: [],
  questions: [],
  clarificationAnswers: [],
  analysis: null,
  reviewStatus: "draft",
};

function renderPage(briefs, callbacks = {}) {
  return render(
    <SavedBriefsPage
      account={{ email: "fixture@example.test" }}
      authBusy={false}
      authError=""
      briefs={briefs}
      onAuthenticate={vi.fn()}
      onDelete={vi.fn()}
      onEdit={vi.fn()}
      onImportLocalBrief={callbacks.onImportLocalBrief || vi.fn()}
      onLogout={vi.fn()}
      onRevokeShare={callbacks.onRevokeShare || vi.fn()}
      onShare={callbacks.onShare || vi.fn()}
      onStartAnalysis={vi.fn()}
    />,
  );
}

describe("saved account briefs", () => {
  it("creates a link that exposes only the intended shareable brief", async () => {
    const onShare = vi.fn().mockResolvedValue(
      "http://localhost:5173/share/fixture-token",
    );
    renderPage(
      [
        {
          id: "fixture-project",
          title: "Fixture project",
          updatedAt: "2026-12-10T10:00:00.000Z",
          workspace,
          source: "account",
          shareEnabled: false,
        },
      ],
      { onShare },
    );

    fireEvent.click(screen.getByRole("button", { name: "Create share link" }));
    expect(await screen.findByText("http://localhost:5173/share/fixture-token")).toBeTruthy();
    expect(screen.getByText(/Anyone with this link can view the brief/)).toBeTruthy();
    expect(onShare).toHaveBeenCalledWith("fixture-project");
  });

  it("allows an owner to revoke an existing share link", () => {
    const onRevokeShare = vi.fn().mockResolvedValue(undefined);
    renderPage(
      [
        {
          id: "fixture-project",
          title: "Fixture project",
          updatedAt: "2026-12-10T10:00:00.000Z",
          workspace,
          source: "account",
          shareEnabled: true,
        },
      ],
      { onRevokeShare },
    );
    fireEvent.click(screen.getByRole("button", { name: "Revoke share link" }));
    expect(onRevokeShare).toHaveBeenCalledWith("fixture-project");
  });

  it("offers explicit import for a browser-only brief", () => {
    const onImportLocalBrief = vi.fn();
    const localBrief = {
      id: "local-project",
      title: "Fixture local project",
      updatedAt: "2026-12-10T10:00:00.000Z",
      workspace,
      source: "device",
    };
    renderPage([localBrief], { onImportLocalBrief });

    fireEvent.click(screen.getByRole("button", { name: "Add to account" }));
    expect(onImportLocalBrief).toHaveBeenCalledWith(localBrief);
  });
});
