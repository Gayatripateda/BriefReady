import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { analyzeProjectRequest } from "./services/aiApi.js";
import {
  createProject,
  getCurrentAccount,
  listProjects,
  loginAccount,
  registerAccount,
  updateProject,
} from "./services/projectsApi.js";
import { saveAuthSession } from "./services/authStorage.js";
import { readSavedBriefs, saveBriefSnapshot } from "./services/savedBriefsStorage.js";
import { analysisFixture } from "./test/analysisFixture.js";

vi.mock("./services/aiApi.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    analyzeProjectRequest: vi.fn(),
  };
});

vi.mock("./services/projectsApi.js", () => ({
  createProject: vi.fn(),
  createShareLink: vi.fn(),
  deleteProject: vi.fn(),
  getCurrentAccount: vi.fn(),
  getSharedBrief: vi.fn(),
  listProjects: vi.fn(),
  loginAccount: vi.fn(),
  logoutAccount: vi.fn(),
  registerAccount: vi.fn(),
  revokeShareLink: vi.fn(),
  updateProject: vi.fn(),
}));

function createDeferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function requestInput() {
  return screen.getByRole("textbox", { name: "Client project request" });
}

function analyzeButton() {
  return within(screen.getByRole("main")).getByRole("button", {
    name: "Analyze request",
  });
}

function renderWorkspace() {
  const app = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Get started" }));
  fireEvent.click(screen.getByRole("button", { name: "Continue as guest" }));
  return app;
}

describe("BriefReady analysis workflow", () => {
  beforeEach(() => {
    window.localStorage.clear();
    analyzeProjectRequest.mockReset();
    createProject.mockReset();
    listProjects.mockReset();
    loginAccount.mockReset();
    registerAccount.mockReset();
    updateProject.mockReset();
    getCurrentAccount.mockResolvedValue({
      id: "fixture-user",
      email: "owner@example.test",
    });
    listProjects.mockResolvedValue([]);
  });

  it("shows the public landing page and its get-started and how-it-works paths", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: "Turn unclear ideas into build-ready requirements.",
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Explore How It Works" }));
    expect(
      screen.getByRole("link", { name: "Explore How It Works" }).getAttribute("href"),
    ).toBe("#how-it-works");
    expect(document.getElementById("how-it-works")).toBeTruthy();
    expect(screen.getByRole("list").children).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(
      screen.getByRole("heading", { name: "Sign in to your workspace." }),
    ).toBeTruthy();
  });

  it("shows loading, renders mocked analysis sections, brief, and clarification question", async () => {
    const deferred = createDeferred();
    analyzeProjectRequest.mockReturnValue(deferred.promise);

    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "  Fixture: create a bookstore website.  " },
    });
    fireEvent.click(analyzeButton());

    expect(await screen.findByText("Analyzing request…")).toBeTruthy();
    expect(requestInput().disabled).toBe(true);
    expect(
      screen.getByText(/This can take a little while; your workspace remains available/),
    ).toBeTruthy();
    expect(analyzeProjectRequest).toHaveBeenCalledWith(
      "Fixture: create a bookstore website.",
    );

    await act(async () => {
      deferred.resolve(analysisFixture);
    });

    expect(await screen.findByText("Analysis complete")).toBeTruthy();
    expect(screen.getByText(analysisFixture.stated[0])).toBeTruthy();
    expect(screen.getByText(analysisFixture.unclear[0])).toBeTruthy();
    expect(screen.getByText(analysisFixture.to_be_confirmed[0])).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    expect(screen.getByLabelText("Project name").value).toBe(
      analysisFixture.project_brief.project_name,
    );
    expect(
      within(screen.getByRole("list")).getByText(
        analysisFixture.deliverables[0],
      ),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(
      screen.getByText(
        analysisFixture.clarification_questions[0].question,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(analysisFixture.clarification_questions[0].reason),
    ).toBeTruthy();
  });

  it("does not submit duplicate analysis requests from repeated form submits", async () => {
    const deferred = createDeferred();
    analyzeProjectRequest.mockReturnValue(deferred.promise);
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: create a bookstore website." },
    });

    const form = requestInput().closest("form");
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(analyzeProjectRequest).toHaveBeenCalledOnce();
    await act(async () => deferred.resolve(analysisFixture));
    expect(await screen.findByText("Analysis complete")).toBeTruthy();
    expect(requestInput().disabled).toBe(false);
  });

  it("saves a draft locally and exposes edit and copy controls", () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Overview" }));
    expect(
      screen.getByText(/Example content is separate from your projects/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    expect(screen.getByText("Example project · demo content.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));
    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));

    expect(
      screen.getByRole("heading", { name: "LearnSphere online learning platform" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy brief" })).toBeTruthy();
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByText("Example project · demo content")).toBeTruthy();
  });

  it("saves account projects through the API without caching them in local workspace storage", async () => {
    loginAccount.mockResolvedValue({
      accessToken: "fixture-account-token",
      user: { id: "fixture-user", email: "owner@example.test" },
    });
    listProjects.mockResolvedValue([]);
    createProject.mockImplementation(async (token, savedWorkspace) => ({
      id: "fixture-server-project",
      title: savedWorkspace.brief.projectName,
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-10T10:00:00.000Z",
      shareEnabled: false,
      workspace: { ...savedWorkspace, savedBriefId: "fixture-server-project" },
    }));
    updateProject.mockImplementation(async (token, id, savedWorkspace) => ({
      id,
      title: savedWorkspace.brief.projectName,
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-11T10:00:00.000Z",
      shareEnabled: false,
      workspace: { ...savedWorkspace, savedBriefId: id },
    }));

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "fixture-account-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Overview", level: 1 }),
    ).toBeTruthy();
    expect(listProjects).toHaveBeenCalledWith("fixture-account-token");

    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));
    expect(
      await screen.findByRole("heading", { name: "owner@example.test" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));
    await waitFor(() => {
      expect(createProject).toHaveBeenCalledWith(
        "fixture-account-token",
        expect.objectContaining({ requestText: expect.any(String) }),
      );
    });
    fireEvent.change(screen.getByLabelText(/Project objective/), {
      target: { value: "Fixture account edit." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(updateProject).toHaveBeenCalledWith(
        "fixture-account-token",
        "fixture-server-project",
        expect.objectContaining({
          brief: expect.objectContaining({
            objective: "Fixture account edit.",
          }),
        }),
      );
    });
    expect(
      window.localStorage.getItem("briefready-workspace-v1"),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));
    expect(
      await screen.findByRole("heading", { name: "LearnSphere online learning platform" }),
    ).toBeTruthy();
  });

  it("imports a local legacy brief while preserving its evidence and impact history", async () => {
    saveBriefSnapshot({
      requestText: "Fixture: original client request.",
      brief: {
        projectName: "Fixture local learning project",
        client: "",
        objective: "Fixture: keep this objective.",
        audience: "",
        scope: "",
        experience: "",
        timeline: "",
        openItems: "",
      },
      deliverables: [
        { id: "fixture-deliverable", text: "Fixture viewer", checked: true },
      ],
      questions: [
        {
          id: "fixture-priority-question",
          question: "Fixture: how should access work?",
          context: "Fixture: access is unclear.",
          answer: "Fixture: enrolled students only.",
          priority: "High",
          priorityExplanation: "Fixture: access changes implementation.",
          impactAreas: ["scope", "implementation"],
          dependsOn: ["fixture-prerequisite"],
          resolved: true,
          historyOnly: false,
          evidence: [
            { phrase: "Fixture: original client request.", start: 0, end: 33 },
          ],
        },
      ],
      clarificationAnswers: [
        {
          question: "Fixture: how should access work?",
          context: "Fixture: access is unclear.",
          answer: "Fixture: enrolled students only.",
          evidence: [
            { phrase: "Fixture: original client request.", start: 0, end: 33 },
          ],
        },
      ],
      analysis: analysisFixture,
      savedBriefId: "",
      reviewStatus: "draft",
      reviewChecklist: {
        requirements: true,
        brief: true,
        deliverables: false,
        questions: true,
      },
      confirmedAt: null,
    });
    loginAccount.mockResolvedValue({
      accessToken: "fixture-account-token",
      user: { id: "fixture-user", email: "owner@example.test" },
    });
    listProjects.mockResolvedValue([]);
    createProject.mockImplementation(async (token, savedWorkspace) => ({
      id: "fixture-imported-project",
      title: savedWorkspace.brief.projectName,
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-10T10:00:00.000Z",
      shareEnabled: false,
      workspace: {
        ...savedWorkspace,
        savedBriefId: "fixture-imported-project",
      },
    }));

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "fixture-account-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Overview", level: 1 }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));
    expect(
      await screen.findByRole("heading", { name: "owner@example.test" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add to account" }));
    await waitFor(() => {
      expect(createProject).toHaveBeenCalledWith(
        "fixture-account-token",
        expect.objectContaining({
          requestText: "Fixture: original client request.",
          analysis: analysisFixture,
        }),
      );
    });
    expect(readSavedBriefs().briefs[0].importedProjectId).toBe(
      "fixture-imported-project",
    );
    expect(createProject.mock.calls[0][1].questions[0]).toMatchObject({
      priority: "High",
      priorityExplanation: "Fixture: access changes implementation.",
      dependsOn: ["fixture-prerequisite"],
      evidence: [
        { phrase: "Fixture: original client request.", start: 0, end: 33 },
      ],
    });
    expect(createProject.mock.calls[0][1].clarificationAnswers[0]).toMatchObject({
      answer: "Fixture: enrolled students only.",
      evidence: [
        { phrase: "Fixture: original client request.", start: 0, end: 33 },
      ],
    });
    expect(
      await screen.findByText("Imported to account"),
    ).toBeTruthy();
  });

  it("shows an API error without displaying analysis results", async () => {
    analyzeProjectRequest.mockRejectedValue(
      new Error("Fixture: backend unavailable."),
    );

    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: request with a backend error." },
    });
    fireEvent.click(analyzeButton());

    const error = await screen.findByRole("alert");
    expect(error.textContent).toContain("Analysis could not be completed");
    expect(error.textContent).toContain("Fixture: backend unavailable.");
    expect(screen.queryByText("Analysis complete")).toBeNull();
    expect(screen.queryByText(analysisFixture.stated[0])).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("Analysis could not be completed")).toBeNull();
  });

  it("allows a manual retry after an initial provider failure", async () => {
    analyzeProjectRequest
      .mockRejectedValueOnce(new Error("Gemini took too long to respond."))
      .mockResolvedValueOnce(analysisFixture);

    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: request for retry." },
    });
    fireEvent.click(analyzeButton());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Gemini took too long to respond.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry analysis" }));
    expect(await screen.findByText("Analysis complete")).toBeTruthy();
    expect(analyzeProjectRequest).toHaveBeenCalledTimes(2);
    expect(analyzeButton().disabled).toBe(false);
  });

  it("keeps answers and the previous analysis when reanalysis fails", async () => {
    analyzeProjectRequest
      .mockResolvedValueOnce(analysisFixture)
      .mockRejectedValueOnce(new Error("Gemini took too long to respond."))
      .mockResolvedValueOnce(analysisFixture);
    renderWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: create a bookstore website." },
    });
    fireEvent.click(analyzeButton());
    expect(await screen.findByText("Analysis complete")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    const answerInput = screen.getByLabelText("Your answer or confirmed detail");
    fireEvent.change(answerInput, {
      target: { value: "Fixture: the client confirms a September launch." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reanalyze with answers" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Your answers and previous analysis are still available.",
    );
    expect(screen.getByLabelText("Your answer or confirmed detail").value).toBe(
      "Fixture: the client confirms a September launch.",
    );
    expect(
      screen.getByText(analysisFixture.clarification_questions[0].question),
    ).toBeTruthy();
    expect(analyzeProjectRequest).toHaveBeenLastCalledWith(
      "Fixture: create a bookstore website.",
      `Question: ${analysisFixture.clarification_questions[0].question}\nClient answer: Fixture: the client confirms a September launch.`,
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry reanalysis" }));
    expect(
      await screen.findByRole("button", { name: "View updated analysis" }),
    ).toBeTruthy();
    expect(analyzeProjectRequest).toHaveBeenCalledTimes(3);
    expect(
      screen.getByLabelText("Your answer or confirmed detail").value,
    ).toBe("Fixture: the client confirms a September launch.");

    fireEvent.click(screen.getByRole("button", { name: "Analyze request" }));
    expect(screen.getByText(analysisFixture.stated[0])).toBeTruthy();
    expect(screen.getByText("Fixture: create a bookstore website.")).toBeTruthy();
  });

  it("navigates from clarifications to the brief without losing an answer", async () => {
    analyzeProjectRequest.mockResolvedValue(analysisFixture);
    renderWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: create a bookstore website." },
    });
    fireEvent.click(analyzeButton());
    expect(await screen.findByText("Analysis complete")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    fireEvent.change(screen.getByLabelText("Your answer or confirmed detail"), {
      target: { value: "Fixture: launch in September." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Continue to Project Brief/ }),
    );
    expect(
      screen.getByRole("heading", { name: "A plan everyone can follow." }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(screen.getByLabelText("Your answer or confirmed detail").value).toBe(
      "Fixture: launch in September.",
    );
  });

  it("supports request controls, theme/sidebar controls, and every navigation route", () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    expect(
      screen.getByRole("heading", { name: "Make the brief clear." }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(requestInput().value).toBe("");
    fireEvent.click(analyzeButton());
    expect(screen.getByText("Request needed")).toBeTruthy();
    expect(analyzeProjectRequest).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Load sample request" }));
    expect(requestInput().value.length).toBeGreaterThan(0);
    expect(screen.getByText("No analysis yet")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(
      screen.getByRole("button", { name: "Expand sidebar" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(screen.getByRole("heading", { name: "Ask the right questions." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    expect(screen.getByRole("heading", { name: "A plan everyone can follow." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Human review" }));
    expect(screen.getByText("Analysis required")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirmed brief" }));
    expect(screen.getByText("No confirmed brief yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));
    expect(screen.getByText("No saved briefs yet")).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "BriefReady home" }));
    expect(
      screen.getByRole("heading", {
        name: "Turn a client request into a clear plan.",
      }),
    ).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Main menu" })).getByRole(
        "button",
        { name: "Saved briefs" },
      ),
    );
    expect(screen.getByText("No saved briefs yet")).toBeTruthy();
  });

  it("guides analysis to the brief and human review back to source evidence", async () => {
    analyzeProjectRequest.mockResolvedValue(analysisFixture);
    renderWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: create a bookstore website." },
    });
    fireEvent.click(analyzeButton());
    expect(await screen.findByText("Analysis complete")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Next, clarify unanswered questions/ }),
    );
    expect(
      screen.getByRole("heading", { name: "Ask the right questions." }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    expect(
      screen.getByText(/The analysis and suggested brief are AI-generated/),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to human review" }),
    );
    expect(
      screen.getByRole("heading", { name: "Review before you confirm." }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Review source evidence" }),
    );
    expect(screen.getByRole("heading", { name: "Make the brief clear." })).toBeTruthy();
    expect(
      screen.getByText(/“Fixture: create a bookstore website\.”/),
    ).toBeTruthy();
  });

  it("starts a clean guest project from the workspace welcome", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue as guest" }));
    expect(
      screen.getByText(/Example content is separate from your projects/),
    ).toBeTruthy();
    expect(screen.getByText("Example project")).toBeTruthy();
    expect(screen.getByText("Demo content · not saved")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));

    expect(
      screen.getByRole("heading", { name: "Make the brief clear." }),
    ).toBeTruthy();
    expect(requestInput().value).toBe("");
    expect(screen.getByText("Untitled project")).toBeTruthy();
  });

  it("shows account projects on return and resumes clarification from the project card", async () => {
    const savedWorkspace = {
      requestText: "Fixture: add membership to the client portal.",
      brief: {
        projectName: "Fixture membership portal",
        client: "",
        objective: "",
        audience: "",
        scope: "",
        experience: "",
        timeline: "",
        openItems: "",
      },
      deliverables: [],
      questions: [
        {
          id: "fixture-access",
          question: "Fixture: who can access the portal?",
          context: "Fixture access decision.",
          answer: "",
          priority: "High",
          resolved: false,
          historyOnly: false,
        },
      ],
      clarificationAnswers: [],
      analysis: analysisFixture,
      savedBriefId: "fixture-saved-project",
      reviewStatus: "draft",
      reviewChecklist: {
        requirements: false,
        brief: false,
        deliverables: false,
        questions: false,
      },
      confirmedAt: null,
    };
    loginAccount.mockResolvedValue({
      accessToken: "fixture-account-token",
      user: { id: "fixture-user", email: "owner@example.test" },
    });
    listProjects.mockResolvedValue([
      {
        id: "fixture-saved-project",
        title: "Fixture membership portal",
        updatedAt: "2026-12-12T10:00:00.000Z",
        workspace: savedWorkspace,
      },
    ]);

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.test" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/), {
      target: { value: "fixture-account-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Good to have you back." }),
    ).toBeTruthy();
    expect(screen.getByText("Fixture membership portal")).toBeTruthy();
    expect(screen.getByText("Awaiting clarification")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      screen.getByRole("heading", { name: "Ask the right questions." }),
    ).toBeTruthy();
    expect(
      screen.getByText("Fixture: who can access the portal?"),
    ).toBeTruthy();
  });

  it("opens and dismisses shared notification and profile panels", () => {
    renderWorkspace();

    expect(
      screen.getByRole("heading", { name: "Overview", level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(
      screen.getByRole("dialog", { name: "Notifications" }),
    ).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Notifications" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open profile menu" }));
    expect(screen.getByRole("dialog", { name: "Profile" })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("dialog", { name: "Profile" })).toBeNull();
  });

  it("opens account entry from Get started and switches to registration", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Get started" }));

    expect(
      await screen.findByRole("heading", { name: "Sign in to your workspace." }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText(/^Password/).minLength).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      screen.getByRole("heading", { name: "Create an account" }),
    ).toBeTruthy();
    expect(screen.getByLabelText(/^Password/).minLength).toBe(12);
  });

  it("validates registration, shows loading, and redirects after success", async () => {
    const deferred = createDeferred();
    registerAccount.mockReturnValue(deferred.promise);
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "new-owner@example.test" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/), {
      target: { value: "short" },
    });
    expect(
      screen.getByLabelText(/^Password/).value.length,
    ).toBeLessThan(screen.getByLabelText(/^Password/).minLength);
    fireEvent.change(screen.getByLabelText(/^Password/), {
      target: { value: "fixture-valid-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByRole("button", { name: "Please wait..." }).disabled).toBe(
      true,
    );
    await act(async () => {
      deferred.resolve({
        accessToken: "fixture-new-account-token",
        user: { id: "fixture-new-user", email: "new-owner@example.test" },
      });
    });
    expect(
      await screen.findByRole("heading", { name: "Overview", level: 1 }),
    ).toBeTruthy();
    expect(registerAccount).toHaveBeenCalledWith(
      "new-owner@example.test",
      "fixture-valid-password",
    );
  });

  it("shows authentication errors and stays on the sign-in entry", async () => {
    loginAccount.mockRejectedValue(new Error("Fixture: invalid credentials."));
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.test" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/), {
      target: { value: "fixture-account-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Fixture: invalid credentials.",
    );
    expect(
      screen.getByRole("heading", { name: "Sign in to your workspace." }),
    ).toBeTruthy();
  });

  it("restores a saved session directly into the workspace", async () => {
    saveAuthSession({
      accessToken: "fixture-restored-token",
      user: { id: "fixture-user", email: "owner@example.test" },
    });

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Overview", level: 1 }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("heading", {
        name: "Turn unclear ideas into build-ready requirements.",
      }),
    ).toBeNull();
    expect(getCurrentAccount).toHaveBeenCalledWith("fixture-restored-token");
  });

  it("surfaces account-project loading errors after successful sign-in", async () => {
    loginAccount.mockResolvedValue({
      accessToken: "fixture-account-token",
      user: { id: "fixture-user", email: "owner@example.test" },
    });
    listProjects.mockRejectedValue(new Error("Fixture: projects unavailable."));
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.test" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/), {
      target: { value: "fixture-account-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Overview", level: 1 }),
    ).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Fixture: projects unavailable.",
    );
  });

  it("preserves answers through reanalysis, review, confirmation, and refresh", async () => {
    const firstAnswer = "Fixture: launch in September.";
    const secondQuestion = {
      question: "Fixture: which payment provider should class packs use?",
      reason: "Fixture: a payment provider was not selected.",
    };
    const secondAnswer = "Fixture: use Stripe.";
    const updatedAnalysis = {
      ...analysisFixture,
      stated: [
        ...analysisFixture.stated,
        "Fixture: the client confirmed a September launch.",
      ],
      to_be_confirmed: ["Fixture: payment provider selection."],
      project_brief: {
        ...analysisFixture.project_brief,
        timeline: "Fixture: September.",
        open_items: ["Fixture: payment provider selection."],
      },
      clarification_questions: [secondQuestion],
    };
    const finalAnalysis = {
      ...updatedAnalysis,
      stated: [...updatedAnalysis.stated, "Fixture: the client selected Stripe."],
      to_be_confirmed: [],
      project_brief: {
        ...updatedAnalysis.project_brief,
        open_items: [],
      },
      clarification_questions: [],
    };
    analyzeProjectRequest
      .mockResolvedValueOnce(analysisFixture)
      .mockResolvedValueOnce(updatedAnalysis)
      .mockResolvedValueOnce(finalAnalysis);

    let app = renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: create a bookstore website." },
    });
    fireEvent.click(analyzeButton());
    expect(await screen.findByText("Analysis complete")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.change(screen.getByLabelText(/Project objective/), {
      target: { value: "Fixture: a bookstore for local readers." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    fireEvent.change(
      screen.getByLabelText("Your answer or confirmed detail"),
      { target: { value: firstAnswer } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Mark resolved" }));

    fireEvent.click(screen.getByRole("button", { name: "Overview" }));
    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(
      screen.getByLabelText("Your answer or confirmed detail").value,
    ).toBe(firstAnswer);

    app.unmount();
    const restoredApp = renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(
      screen.getByLabelText("Your answer or confirmed detail").value,
    ).toBe(firstAnswer);
    expect(screen.getByRole("button", { name: "Resolved" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Analyze request" }));
    expect(requestInput().value).toBe("Fixture: create a bookstore website.");
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    expect(screen.getByLabelText(/Project objective/).value).toBe(
      "Fixture: a bookstore for local readers.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));

    fireEvent.click(
      screen.getByRole("button", { name: "Reanalyze with answers" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "View updated analysis" }),
    );
    expect(
      screen.getByRole("heading", { name: "Make the brief clear." }),
    ).toBeTruthy();
    expect(screen.getByText("Fixture: payment provider selection.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(analyzeProjectRequest).toHaveBeenLastCalledWith(
      "Fixture: create a bookstore website.",
      "Question: Fixture: when should the bookstore website launch?\nClient answer: Fixture: launch in September.",
    );

    fireEvent.change(
      screen.getByLabelText("Your answer or confirmed detail"),
      { target: { value: secondAnswer } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Reanalyze with answers" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "View updated analysis" }),
    );
    expect(
      screen.getByRole("button", { name: /Next, shape the project brief/ }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Next, shape the project brief/ }),
    );
    expect(
      screen.getByRole("heading", { name: "A plan everyone can follow." }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(analyzeProjectRequest).toHaveBeenLastCalledWith(
      "Fixture: create a bookstore website.",
      [
        `Question: ${analysisFixture.clarification_questions[0].question}\nClient answer: ${firstAnswer}`,
        `Question: ${secondQuestion.question}\nClient answer: ${secondAnswer}`,
      ].join("\n\n"),
    );

    fireEvent.click(screen.getByRole("button", { name: "Overview" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      screen.getByRole("heading", { name: "Review before you confirm." }),
    ).toBeTruthy();
    expect(screen.getByText("Fixture: the client selected Stripe.")).toBeTruthy();
    expect(screen.getByText(firstAnswer)).toBeTruthy();
    expect(screen.getByText(secondAnswer)).toBeTruthy();
    expect(screen.getByText("Fixture: September.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit project brief" }));
    fireEvent.change(screen.getByLabelText(/Project objective/), {
      target: { value: "Fixture: human-approved objective." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    fireEvent.click(screen.getByRole("button", { name: "Human review" }));
    expect(screen.getByText("Fixture: human-approved objective.")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Confirm brief" }).disabled,
    ).toBe(true);

    for (const section of [
      "Requirements",
      "Project brief",
      "Deliverables",
      "Clarifications",
    ]) {
      fireEvent.click(
        screen.getByRole("checkbox", { name: new RegExp(section) }),
      );
    }
    fireEvent.click(screen.getByRole("button", { name: "Confirm brief" }));

    expect(
      await screen.findByRole("heading", {
        name: "Fixture bookstore website",
      }),
    ).toBeTruthy();
    expect(screen.getByText("Confirmed")).toBeTruthy();
    expect(screen.getByText("Fixture: the client selected Stripe.")).toBeTruthy();
    expect(screen.getByText(firstAnswer)).toBeTruthy();
    expect(screen.getByText(secondAnswer)).toBeTruthy();
    expect(screen.getByText("Fixture: human-approved objective.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Overview" }));
    fireEvent.click(screen.getByRole("button", { name: "View brief" }));
    expect(screen.getByText("Confirmed")).toBeTruthy();

    restoredApp.unmount();
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Confirmed brief" }));
    expect(screen.getByText("Fixture: the client selected Stripe.")).toBeTruthy();
    expect(screen.getByText(firstAnswer)).toBeTruthy();
    expect(screen.getByText(secondAnswer)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));
    expect(screen.getByText("Confirmed")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Fixture bookstore website" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText(/Project objective/).value).toBe(
      "Fixture: human-approved objective.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Confirmed brief" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Edit and review again" }),
    );
    expect(screen.getByLabelText(/Project objective/).value).toBe(
      "Fixture: human-approved objective.",
    );
    expect(
      window.localStorage.getItem("briefready-workspace-v1"),
    ).toContain("Fixture: use Stripe.");
  });

  it("clears a deleted saved-brief link before creating another snapshot", () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));
    const firstId = JSON.parse(
      window.localStorage.getItem("briefready-saved-briefs-v1"),
    ).briefs[0].id;

    fireEvent.click(screen.getByRole("button", { name: "Saved briefs" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Remove LearnSphere online learning platform" }),
    );
    expect(screen.getByText("No saved briefs yet")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));
    const newId = JSON.parse(
      window.localStorage.getItem("briefready-saved-briefs-v1"),
    ).briefs[0].id;
    expect(newId).not.toBe(firstId);
  });

  it("does not confirm or show success when saving the confirmed brief fails", async () => {
    analyzeProjectRequest.mockResolvedValue(analysisFixture);
    renderWorkspace();

    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: a request that can be reviewed." },
    });
    fireEvent.click(analyzeButton());
    expect(await screen.findByText("Analysis complete")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Human review" }));
    for (const section of [
      "Requirements",
      "Project brief",
      "Deliverables",
      "Clarifications",
    ]) {
      fireEvent.click(
        screen.getByRole("checkbox", { name: new RegExp(section) }),
      );
    }
    expect(
      JSON.parse(window.localStorage.getItem("briefready-workspace-v1"))
        .reviewChecklist,
    ).toEqual({
      requirements: true,
      brief: true,
      deliverables: true,
      questions: true,
    });

    const originalSetItem = Storage.prototype.setItem;
    const setItemSpy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(function (key, value) {
        if (key === "briefready-saved-briefs-v1") {
          throw new DOMException("Storage is full.", "QuotaExceededError");
        }
        return originalSetItem.call(this, key, value);
      });

    expect(
      screen.getByRole("button", { name: "Confirm brief" }).disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Confirm brief" }));

    expect(setItemSpy).toHaveBeenCalledWith(
      "briefready-saved-briefs-v1",
      expect.any(String),
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Review before you confirm." }),
    ).toBeTruthy();
    expect(
      screen.queryByText("Brief confirmed and saved in this browser."),
    ).toBeNull();
    setItemSpy.mockRestore();
  });

  it("shows a save error without success when saving a draft brief fails", () => {
    const originalSetItem = Storage.prototype.setItem;
    const setItemSpy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(function (key, value) {
        if (key === "briefready-saved-briefs-v1") {
          throw new DOMException("Storage is full.", "QuotaExceededError");
        }
        return originalSetItem.call(this, key, value);
      });

    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(
      screen.queryByText("Brief saved in this browser."),
    ).toBeNull();
    expect(setItemSpy).toHaveBeenCalledWith(
      "briefready-saved-briefs-v1",
      expect.any(String),
    );
    setItemSpy.mockRestore();
  });

  it("keeps an existing saved brief when the request changes", () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));
    const firstId = JSON.parse(
      window.localStorage.getItem("briefready-saved-briefs-v1"),
    ).briefs[0].id;

    fireEvent.click(screen.getByRole("button", { name: "Analyze request" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: start an unrelated design project." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    fireEvent.click(screen.getByRole("button", { name: "Save to saved briefs" }));

    const saved = JSON.parse(
      window.localStorage.getItem("briefready-saved-briefs-v1"),
    ).briefs;
    expect(saved).toHaveLength(2);
    expect(saved.map((brief) => brief.id)).toContain(firstId);
  });

  it("clears answers from the prior analysis when the original request changes", async () => {
    analyzeProjectRequest.mockResolvedValue(analysisFixture);

    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Start a new project" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: a request that will be replaced." },
    });
    fireEvent.click(analyzeButton());
    expect(await screen.findByText("Analysis complete")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    fireEvent.change(
      screen.getByLabelText("Your answer or confirmed detail"),
      { target: { value: "Fixture: answer for the first request." } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Analyze request" }));
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: a different client request." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Clarifications" }));
    expect(
      screen.queryByText("Fixture: answer for the first request."),
    ).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem("briefready-workspace-v1"))
        .clarificationAnswers,
    ).toEqual([]);
  });
});
