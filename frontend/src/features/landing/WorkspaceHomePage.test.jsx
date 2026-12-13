import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import WorkspaceHomePage from "./WorkspaceHomePage.jsx";
import { sampleRequest } from "../analysis/sampleData.js";

function createWorkspace(overrides = {}) {
  return {
    requestText: "Fixture: build a project.",
    brief: { projectName: "Fixture active project" },
    deliverables: [],
    questions: [],
    analysis: null,
    savedBriefId: "",
    reviewStatus: "draft",
    ...overrides,
  };
}

function createProject(id, workspace, overrides = {}) {
  return {
    id,
    title: workspace.brief.projectName,
    updatedAt: "2026-12-12T10:00:00.000Z",
    source: "account",
    workspace,
    ...overrides,
  };
}

function renderHome({
  workspace = createWorkspace(),
  projects = [],
  onNewProject = vi.fn(),
  onNavigate = vi.fn(),
  onResumeProject = vi.fn(),
  ...props
} = {}) {
  return {
    onNewProject,
    onNavigate,
    onResumeProject,
    ...render(
      <WorkspaceHomePage
        accountEmail="owner@example.test"
        authBusy={false}
        onNavigate={onNavigate}
        onNewProject={onNewProject}
        onResumeProject={onResumeProject}
        projects={projects}
        workspace={workspace}
        {...props}
      />,
    ),
  };
}

describe("workspace home", () => {
  it("welcomes a first-time user and explains the first step", () => {
    const onNewProject = vi.fn();
    renderHome({
      workspace: createWorkspace({ requestText: sampleRequest }),
      onNewProject,
    });

    expect(
      screen.getByRole("heading", {
        name: "Turn a client request into a clear plan.",
      }),
    ).toBeTruthy();
    expect(screen.getByText(/analyze what a client said, clarify what is missing, and review/)).toBeTruthy();
    expect(screen.getByRole("list", { name: "Project workflow" }).textContent).toContain(
      "Analyze",
    );
    expect(screen.getByRole("list", { name: "Project workflow" }).textContent).toContain(
      "Clarify",
    );
    expect(screen.getByRole("list", { name: "Project workflow" }).textContent).toContain(
      "Review",
    );
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    expect(onNewProject).toHaveBeenCalledOnce();
  });

  it("keeps example content separate from the empty actual-project state", () => {
    renderHome({ workspace: createWorkspace({ requestText: sampleRequest }) });

    expect(
      screen.getByText(/Example content is separate from your projects/),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "LearnSphere online learning platform" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Continue working" })).toBeNull();
  });

  it("highlights clarification status and resumes the saved project at its next step", () => {
    const projectWorkspace = createWorkspace({
      analysis: { stated: ["Fixture requirement."] },
      questions: [
        {
          historyOnly: false,
          resolved: false,
          answer: "",
        },
      ],
    });
    const project = createProject("project-clarify", projectWorkspace);
    const { onResumeProject } = renderHome({
      workspace: createWorkspace({ requestText: sampleRequest }),
      projects: [project],
    });

    expect(screen.getByText("Awaiting clarification")).toBeTruthy();
    expect(screen.getByText(/Last active .*12.*2026/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onResumeProject).toHaveBeenCalledWith(project, "questions");
  });

  it("routes completed analysis to review and confirmed projects to their brief", () => {
    const readyProject = createProject(
      "project-review",
      createWorkspace({
        brief: { projectName: "Fixture ready project" },
        analysis: { stated: ["Fixture requirement."] },
      }),
    );
    const confirmedProject = createProject(
      "project-confirmed",
      createWorkspace({
        brief: { projectName: "Fixture confirmed project" },
        analysis: { stated: ["Fixture requirement."] },
        reviewStatus: "confirmed",
      }),
    );
    const { onResumeProject } = renderHome({
      workspace: createWorkspace({ requestText: sampleRequest }),
      projects: [readyProject, confirmedProject],
    });

    expect(screen.getByText("Ready for review")).toBeTruthy();
    expect(screen.getByText("Confirmed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "View brief" }));
    expect(onResumeProject).toHaveBeenNthCalledWith(1, readyProject, "review");
    expect(onResumeProject).toHaveBeenNthCalledWith(
      2,
      confirmedProject,
      "confirmed",
    );
  });

  it("does not duplicate the active saved project", () => {
    const projectWorkspace = createWorkspace({
      analysis: { stated: ["Fixture requirement."] },
      savedBriefId: "project-one",
    });
    renderHome({
      workspace: projectWorkspace,
      projects: [createProject("project-one", projectWorkspace)],
    });

    expect(screen.getAllByRole("heading", { name: "Fixture active project" })).toHaveLength(1);
    expect(screen.queryByText("ACTIVE WORKSPACE")).toBeNull();
  });

  it("shows loading instead of a false empty state while saved projects load", () => {
    renderHome({
      workspace: createWorkspace({ requestText: sampleRequest }),
      authBusy: true,
    });

    expect(screen.getByRole("status").textContent).toContain(
      "Loading your saved projects",
    );
    expect(screen.queryByText(/No projects to continue/)).toBeNull();
  });

  it("does not mistake an account project-load error for a new empty account", () => {
    renderHome({
      workspace: createWorkspace({ requestText: sampleRequest }),
      accountProjectsLoaded: false,
      authError: "Fixture: account projects are unavailable.",
    });

    expect(screen.queryByText("WELCOME TO BRIEFREADY")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      "Saved projects could not be loaded",
    );
  });
});
