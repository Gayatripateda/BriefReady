import { useEffect, useRef, useState } from "react";
import AppShell from "./components/layout/AppShell.jsx";
import AnalysisPage from "./features/analysis/AnalysisPage.jsx";
import ConfirmedBriefPage from "./features/confirmed-brief/ConfirmedBriefPage.jsx";
import AuthEntryPage from "./features/landing/AuthEntryPage.jsx";
import {
  isExampleRequest,
  sampleRequest,
} from "./features/analysis/sampleData.js";
import ClarificationPage from "./features/clarifications/ClarificationPage.jsx";
import HumanReviewPage from "./features/review/HumanReviewPage.jsx";
import LandingPage from "./features/landing/LandingPage.jsx";
import WorkspaceHomePage from "./features/landing/WorkspaceHomePage.jsx";
import ProjectBriefPage from "./features/project-brief/ProjectBriefPage.jsx";
import SavedBriefsPage from "./features/saved-briefs/SavedBriefsPage.jsx";
import SharedBriefPage from "./features/saved-briefs/SharedBriefPage.jsx";
import {
  getWorkspaceStorageError,
  readWorkspace,
  saveWorkspace,
} from "./services/workspaceStorage.js";
import {
  markSavedBriefImported,
  readSavedBriefs,
  removeSavedBrief,
  saveBriefSnapshot,
} from "./services/savedBriefsStorage.js";
import { analyzeProjectRequest } from "./services/aiApi.js";
import { clearAuthSession, readAuthSession, saveAuthSession } from "./services/authStorage.js";
import {
  createProject,
  createShareLink,
  deleteProject,
  getCurrentAccount,
  listProjects,
  loginAccount,
  logoutAccount,
  registerAccount,
  revokeShareLink,
  updateProject,
} from "./services/projectsApi.js";
import { mapAnalysisToWorkspace } from "./services/analysisMapping.js";
import { normalizeClarificationAnswers } from "./services/clarificationAnswers.js";
import { reassessClarificationPriorities } from "./services/clarificationPrioritization.js";

const THEME_STORAGE_KEY = "briefready-theme";
const THEME_STORAGE_ERROR_NAMES = ["SecurityError", "QuotaExceededError"];
const REVIEW_SECTIONS = ["requirements", "brief", "deliverables", "questions"];

function emptyReviewChecklist() {
  return Object.fromEntries(REVIEW_SECTIONS.map((section) => [section, false]));
}

function isStorageError(error) {
  return (
    typeof DOMException !== "undefined" &&
    error instanceof DOMException &&
    THEME_STORAGE_ERROR_NAMES.includes(error.name)
  );
}

function getSavedTheme() {
  try {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "dark";
  } catch (error) {
    if (!isStorageError(error)) {
      throw error;
    }

    console.warn("Theme storage is unavailable; using dark theme.", error);
    return "dark";
  }
}

function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    if (!isStorageError(error)) {
      throw error;
    }

    console.warn("Theme preference could not be saved.", error);
  }
}

function App() {
  const [restoredWorkspace] = useState(readWorkspace);
  const [restoredSavedBriefs] = useState(readSavedBriefs);
  const [restoredAuth] = useState(readAuthSession);
  const [workspace, setWorkspace] = useState(restoredWorkspace.workspace);
  const [localSavedBriefs, setLocalSavedBriefs] = useState(
    restoredSavedBriefs.briefs,
  );
  const [accountProjects, setAccountProjects] = useState([]);
  const [accountProjectsLoaded, setAccountProjectsLoaded] = useState(false);
  const [authSession, setAuthSession] = useState(restoredAuth.session);
  const [authBusy, setAuthBusy] = useState(Boolean(restoredAuth.session));
  const [authError, setAuthError] = useState(restoredAuth.error);
  const [activeView, setActiveView] = useState(
    restoredAuth.session ? "home" : "landing",
  );
  const [theme, setTheme] = useState(getSavedTheme);
  const [notice, setNotice] = useState("");
  const [analysisState, setAnalysisState] = useState({
    status: restoredWorkspace.workspace.analysis ? "success" : "idle",
    message: "",
  });
  const [storageError, setStorageError] = useState(
    restoredWorkspace.error || restoredSavedBriefs.error,
  );
  const [storageWarning, setStorageWarning] = useState(
    restoredWorkspace.warning,
  );
  const workspaceRef = useRef(restoredWorkspace.workspace);
  const noticeTimeout = useRef(null);
  const analysisRunId = useRef(0);
  const analysisInFlight = useRef(false);
  const savedBriefs = [
    ...accountProjects.map((project) => ({ ...project, source: "account" })),
    ...localSavedBriefs.map((brief) => ({ ...brief, source: "device" })),
  ];

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!restoredAuth.session) {
      return undefined;
    }

    let active = true;
    const token = restoredAuth.session.accessToken;
    Promise.resolve()
      .then(async () => {
        const account = await getCurrentAccount(token);
        const projects = await listProjects(token);
        if (active) {
          setAuthSession({ ...restoredAuth.session, user: account });
          setAccountProjects(projects);
          setAccountProjectsLoaded(true);
          setAuthError("");
        }
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        if (error.status === 401) {
          try {
            clearAuthSession();
          } catch (clearError) {
            setAuthError(
              clearError instanceof Error
                ? clearError.message
                : "The expired account session could not be cleared.",
            );
            setAuthSession(null);
            setActiveView("landing");
            return;
          }
          setAuthSession(null);
          setAccountProjects([]);
          setAccountProjectsLoaded(false);
          setAuthError("Your saved session expired. Please sign in again.");
          setActiveView("landing");
        } else {
          setAuthError(
            error instanceof Error
              ? error.message
              : "Account projects could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setAuthBusy(false);
        }
      });

    return () => {
      active = false;
    };
  }, [restoredAuth.session]);

  useEffect(
    () => () => {
      window.clearTimeout(noticeTimeout.current);
    },
    [],
  );

  function showNotice(message) {
    window.clearTimeout(noticeTimeout.current);
    setNotice(message);
    noticeTimeout.current = window.setTimeout(() => setNotice(""), 3500);
  }

  function persistWorkspace(nextWorkspace) {
    if (authSession) {
      return true;
    }

    try {
      saveWorkspace(nextWorkspace);
      setStorageError("");
      setStorageWarning("");
      return true;
    } catch (error) {
      setStorageError(getWorkspaceStorageError(error));
      return false;
    }
  }

  function updateWorkspace(changes) {
    const nextWorkspace = { ...workspaceRef.current, ...changes };
    workspaceRef.current = nextWorkspace;
    setWorkspace(nextWorkspace);
    persistWorkspace(nextWorkspace);
  }

  function handleBriefChange(field, value) {
    updateWorkspace({
      brief: { ...workspaceRef.current.brief, [field]: value },
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
  }

  function handleRequestChange(value) {
    if (analysisInFlight.current) {
      return;
    }

    analysisRunId.current += 1;
    updateWorkspace({
      requestText: value,
      analysis: null,
      questions: [],
      clarificationAnswers: [],
      savedBriefId: "",
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
    setAnalysisState({ status: "idle" });
  }

  async function runAnalysis(requestText, mode, clarificationContext = "") {
    if (analysisInFlight.current) {
      return;
    }

    const request = requestText.trim();
    if (!request) {
      setAnalysisState({
        status: "empty",
        message: "Add a client request before starting an analysis.",
      });
      return;
    }
    if (request.length > 4000 || clarificationContext.length > 4000) {
      setAnalysisState({
        status: "error",
        message:
          "The original request and clarification context must each fit within 4,000 characters.",
      });
      return;
    }

    const runId = analysisRunId.current + 1;
    analysisRunId.current = runId;
    analysisInFlight.current = true;
    setAnalysisState({ status: "loading", message: "", mode });

    try {
      const analysis = clarificationContext
        ? await analyzeProjectRequest(request, clarificationContext)
        : await analyzeProjectRequest(request);
      if (runId !== analysisRunId.current) {
        return;
      }

      updateWorkspace(
        mapAnalysisToWorkspace(analysis, workspaceRef.current),
      );
      setAnalysisState({ status: "success", message: "", mode });
    } catch (error) {
      if (runId !== analysisRunId.current) {
        return;
      }

      setAnalysisState({
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "The analysis request failed. Please try again.",
      });
    } finally {
      analysisInFlight.current = false;
    }
  }

  async function handleAnalyzeRequest(event) {
    event.preventDefault();
    await runAnalysis(workspaceRef.current.requestText, "analysis");
  }

  async function handleRetryAnalysis() {
    if (analysisState.mode === "reanalyze") {
      await handleReanalyze();
      return;
    }
    await runAnalysis(workspaceRef.current.requestText, "analysis");
  }

  async function handleReanalyze() {
    const answeredQuestions = normalizeClarificationAnswers(
      workspaceRef.current.clarificationAnswers,
      workspaceRef.current.questions,
    );
    if (!answeredQuestions.length) {
      setAnalysisState({
        status: "error",
        message: "Add at least one client answer before reanalyzing.",
      });
      return;
    }

    const clarificationText = answeredQuestions
      .map(
        (question) =>
          `Question: ${question.question}\nClient answer: ${question.answer.trim()}`,
      )
      .join("\n\n");
    await runAnalysis(
      workspaceRef.current.requestText,
      "reanalyze",
      clarificationText,
    );
  }

  async function handleAuthenticate({ email, password, mode }) {
    setAuthBusy(true);
    setAuthError("");
    try {
      const session =
        mode === "register"
          ? await registerAccount(email, password)
          : await loginAccount(email, password);
      saveAuthSession(session);
      setAuthSession(session);
      setActiveView("home");
      const projects = await listProjects(session.accessToken);
      setAccountProjects(projects);
      setAccountProjectsLoaded(true);
      setStorageError("");
      showNotice("Signed in. Your account projects are ready.");
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "The account request failed.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    if (!authSession) {
      return;
    }

    let logoutError = "";
    try {
      await logoutAccount(authSession.accessToken);
    } catch (error) {
      logoutError =
        error instanceof Error
          ? `Signed out here, but the server session could not be revoked: ${error.message}`
          : "Signed out here, but the server session could not be revoked.";
    }

    try {
      clearAuthSession();
    } catch (error) {
      logoutError = error instanceof Error ? error.message : "Local sign-out failed.";
    }
    const restored = readWorkspace();
    workspaceRef.current = restored.workspace;
    setWorkspace(restored.workspace);
    setStorageError(restored.error);
    setStorageWarning(restored.warning);
    setAnalysisState({
      status: restored.workspace.analysis ? "success" : "idle",
      message: "",
    });
    setAuthSession(null);
    setAccountProjects([]);
    setAccountProjectsLoaded(false);
    setActiveView("landing");
    setAuthError(logoutError);
  }

  async function saveAccountProject(projectWorkspace) {
    if (!authSession) {
      throw new Error("Sign in before saving a project to your account.");
    }
    if (authBusy) {
      throw new Error("Wait for your account projects to finish loading.");
    }
    if (!accountProjectsLoaded) {
      throw new Error("Account projects are unavailable until they finish loading.");
    }

    const projectId = projectWorkspace.savedBriefId;
    const existsOnAccount = accountProjects.some(
      (project) => project.id === projectId,
    );
    const project = existsOnAccount
      ? await updateProject(authSession.accessToken, projectId, projectWorkspace)
      : await createProject(authSession.accessToken, projectWorkspace);
    setAccountProjects((current) => [
      project,
      ...current.filter((item) => item.id !== project.id),
    ]);
    return project;
  }

  function handleLoadSampleRequest() {
    analysisRunId.current += 1;
    updateWorkspace({
      requestText: sampleRequest,
      analysis: null,
      questions: [],
      clarificationAnswers: [],
      savedBriefId: "",
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
    setAnalysisState({ status: "idle" });
    showNotice("Example request loaded. No analysis was run.");
  }

  function handleClearRequest() {
    analysisRunId.current += 1;
    updateWorkspace({
      requestText: "",
      analysis: null,
      questions: [],
      clarificationAnswers: [],
      savedBriefId: "",
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
    setAnalysisState({ status: "idle" });
  }

  function handleStartNewProject() {
    analysisRunId.current += 1;
    updateWorkspace({
      requestText: "",
      brief: {
        projectName: "",
        client: "",
        objective: "",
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
      savedBriefId: "",
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
    setAnalysisState({ status: "idle" });
    setActiveView("analysis");
  }

  function handleResumeProject(savedProject, destination) {
    updateWorkspace(savedProject.workspace);
    setAnalysisState({
      status: savedProject.workspace.analysis ? "success" : "idle",
      message: "",
    });
    setActiveView(destination);
  }

  async function handleSaveWorkspace() {
    if (authSession) {
      try {
        const project = await saveAccountProject(workspaceRef.current);
        updateWorkspace({ savedBriefId: project.id });
        setStorageError("");
        showNotice("Project saved to your account.");
      } catch (error) {
        setStorageError(
          error instanceof Error ? error.message : "The project could not be saved.",
        );
      }
      return;
    }

    if (persistWorkspace(workspaceRef.current)) {
      showNotice("Workspace saved in this browser.");
    }
  }

  async function handleSaveBrief() {
    if (authSession) {
      try {
        const project = await saveAccountProject(workspaceRef.current);
        updateWorkspace({ savedBriefId: project.id });
        setStorageError("");
        showNotice("Project saved to your account.");
      } catch (error) {
        setStorageError(
          error instanceof Error ? error.message : "The project could not be saved.",
        );
      }
      return;
    }

    try {
      const result = saveBriefSnapshot(workspaceRef.current);
      setLocalSavedBriefs(result.briefs);
      updateWorkspace({ savedBriefId: result.id });
      showNotice("Brief saved in this browser.");
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "The brief could not be saved.",
      );
    }
  }

  async function handleDeleteSavedBrief(savedBrief) {
    try {
      if (savedBrief.source === "account") {
        await deleteProject(authSession.accessToken, savedBrief.id);
        setAccountProjects((current) =>
          current.filter((project) => project.id !== savedBrief.id),
        );
      } else {
        setLocalSavedBriefs(removeSavedBrief(savedBrief.id));
      }
      if (workspaceRef.current.savedBriefId === savedBrief.id) {
        updateWorkspace({ savedBriefId: "" });
      }
      setStorageError("");
      showNotice("Saved brief removed.");
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "The saved brief could not be removed.",
      );
    }
  }

  function handleOpenSavedBrief(savedBrief) {
    updateWorkspace(savedBrief.workspace);
    setAnalysisState({
      status: savedBrief.workspace.analysis ? "success" : "idle",
      message: "",
    });
    setActiveView("brief");
  }

  async function handleImportLocalBrief(savedBrief) {
    if (!authSession) {
      return;
    }
    try {
      const project = await createProject(authSession.accessToken, {
        ...savedBrief.workspace,
        savedBriefId: "",
      });
      setAccountProjects((current) => [project, ...current]);
      setLocalSavedBriefs(
        markSavedBriefImported(savedBrief.id, project.id),
      );
      setStorageError("");
      showNotice("A copy of this brief was added to your account.");
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "The local brief could not be imported.",
      );
    }
  }

  async function handleShareProject(projectId) {
    if (!authSession) {
      throw new Error("Sign in before sharing a project.");
    }
    const result = await createShareLink(authSession.accessToken, projectId);
    setAccountProjects((current) =>
      current.map((project) =>
        project.id === projectId ? { ...project, shareEnabled: true } : project,
      ),
    );
    return `${window.location.origin}/share/${result.share_token}`;
  }

  async function handleRevokeProjectShare(projectId) {
    if (!authSession) {
      throw new Error("Sign in before revoking a share link.");
    }
    await revokeShareLink(authSession.accessToken, projectId);
    setAccountProjects((current) =>
      current.map((project) =>
        project.id === projectId ? { ...project, shareEnabled: false } : project,
      ),
    );
  }

  function handleQuestionAnswerChange(id, answer) {
    const question = workspaceRef.current.questions.find(
      (item) => item.id === id,
    );
    if (!question) {
      return;
    }

    const clarificationAnswers = normalizeClarificationAnswers(
      workspaceRef.current.clarificationAnswers,
      workspaceRef.current.questions,
    ).filter(
      (item) =>
        item.question !== question.question || item.context !== question.context,
    );
    if (answer.trim()) {
      clarificationAnswers.push({
        question: question.question,
        context: question.context,
        answer,
        evidence: Array.isArray(question.evidence) ? question.evidence : [],
      });
    }

    const updatedQuestions = workspaceRef.current.questions.map((item) =>
      item.id === id ? { ...item, answer } : item,
    );
    updateWorkspace({
      questions: reassessClarificationPriorities(updatedQuestions),
      clarificationAnswers,
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
  }

  function handleReviewChecklistChange(section, checked) {
    updateWorkspace({
      reviewChecklist: {
        ...workspaceRef.current.reviewChecklist,
        [section]: checked,
      },
      reviewStatus: "draft",
      confirmedAt: null,
    });
  }

  async function handleConfirmBrief() {
    const checklist = workspaceRef.current.reviewChecklist;
    if (
      !workspaceRef.current.analysis ||
      !REVIEW_SECTIONS.every((section) => checklist[section])
    ) {
      return;
    }

    const confirmedWorkspace = {
      ...workspaceRef.current,
      reviewStatus: "confirmed",
      confirmedAt: new Date().toISOString(),
    };
    try {
      if (authSession) {
        const project = await saveAccountProject(confirmedWorkspace);
        updateWorkspace({ ...confirmedWorkspace, savedBriefId: project.id });
      } else {
        const result = saveBriefSnapshot(confirmedWorkspace);
        setLocalSavedBriefs(result.briefs);
        updateWorkspace({ ...confirmedWorkspace, savedBriefId: result.id });
      }
      setStorageError("");
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : "The confirmed brief could not be saved.",
      );
      return;
    }
    setActiveView("confirmed");
    showNotice(
      authSession
        ? "Brief confirmed and saved to your account."
        : "Brief confirmed and saved in this browser.",
    );
  }

  function handleEditConfirmedBrief() {
    updateWorkspace({
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
    setActiveView("brief");
  }

  function handleToggleDeliverable(id) {
    updateWorkspace({
      deliverables: workspaceRef.current.deliverables.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
  }

  function handleToggleQuestion(id) {
    updateWorkspace({
      questions: workspaceRef.current.questions.map((question) =>
        question.id === id
          ? {
              ...question,
              resolved: !question.resolved,
              historyOnly: false,
            }
          : question,
      ),
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
  }

  const sharedRoute = /^\/share\/([A-Za-z0-9_-]+)\/?$/.exec(
    window.location.pathname,
  );
  if (sharedRoute) {
    return <SharedBriefPage shareToken={sharedRoute[1]} />;
  }

  if (activeView === "landing") {
    return (
      <LandingPage
        onGetStarted={() => setActiveView("auth")}
        theme={theme}
      />
    );
  }

  if (activeView === "auth") {
    return (
      <AuthEntryPage
        authBusy={authBusy}
        authError={authError}
        onAuthenticate={handleAuthenticate}
        onBack={() => setActiveView("landing")}
        onContinueAsGuest={() => setActiveView("home")}
        theme={theme}
      />
    );
  }

  if (restoredAuth.session && authBusy) {
    return (
      <div className="app-root br-public-root" data-theme={theme}>
        <main className="br-session-loading" role="status">
          <span className="br-public-brand-mark">
            <span aria-hidden="true">B</span>
          </span>
          <p>Restoring your workspace...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="app-root" data-theme={theme}>
      <AppShell
        accountEmail={authSession?.user.email || ""}
        activeView={activeView}
        isExampleProject={isExampleRequest(workspace.requestText)}
        projectName={workspace.brief.projectName}
        onOpenAccount={() => setActiveView("saved")}
        onNavigate={setActiveView}
        onToggleTheme={() =>
          setTheme((currentTheme) => (currentTheme === "dark" ? "light" : "dark"))
        }
        theme={theme}
      >
        <div className="br-main-content">
          {storageWarning && (
            <div className="br-storage-warning" role="status">
              <span>{storageWarning}</span>
              <button
                aria-label="Dismiss saved-data warning"
                onClick={() => setStorageWarning("")}
                type="button"
              >
                Dismiss
              </button>
            </div>
          )}
          {storageError && (
            <p className="br-storage-error" role="alert">
              {storageError}
            </p>
          )}
          {authError && activeView !== "saved" && (
            <p className="br-storage-error" role="alert">
              {authError}
            </p>
          )}
          {activeView === "home" && (
            <WorkspaceHomePage
              accountEmail={authSession?.user.email || ""}
              accountProjectsLoaded={accountProjectsLoaded}
              authError={authError}
              authBusy={authBusy}
              onNavigate={setActiveView}
              onNewProject={handleStartNewProject}
              onResumeProject={handleResumeProject}
              projects={savedBriefs.filter(
                (project) =>
                  project.source === "account" ||
                  !project.importedProjectId ||
                  !accountProjects.some(
                    (accountProject) =>
                      accountProject.id === project.importedProjectId,
                  ),
              )}
              workspace={workspace}
            />
          )}
          {activeView === "analysis" && (
            <AnalysisPage
              analysisResult={workspace.analysis}
              analysisState={analysisState}
              onAnalyze={handleAnalyzeRequest}
              onClearRequest={handleClearRequest}
              onLoadSample={handleLoadSampleRequest}
              onOpenBrief={() => setActiveView("brief")}
              onOpenQuestions={() => setActiveView("questions")}
              onRequestChange={handleRequestChange}
              onRetry={handleRetryAnalysis}
              onResetAnalysis={() =>
                setAnalysisState({
                  status: workspaceRef.current.analysis ? "success" : "idle",
                  message: "",
                })
              }
              questions={workspace.questions}
              requestText={workspace.requestText}
            />
          )}
          {activeView === "brief" && (
            <ProjectBriefPage
              analysisResult={workspace.analysis}
              brief={workspace.brief}
              deliverables={workspace.deliverables}
              isExample={isExampleRequest(workspace.requestText)}
              onBriefChange={handleBriefChange}
              onOpenReview={() => setActiveView("review")}
              onSave={handleSaveWorkspace}
              onSaveBrief={handleSaveBrief}
              saveHint={
                authSession
                  ? "Save changes to sync this project."
                  : "Edits auto-save in this browser"
              }
              onToggleDeliverable={handleToggleDeliverable}
            />
          )}
          {activeView === "questions" && (
            <ClarificationPage
              analysisResult={workspace.analysis}
              analysisState={analysisState}
              onAnswerChange={handleQuestionAnswerChange}
              onReanalyze={handleReanalyze}
              onToggleQuestion={handleToggleQuestion}
              onViewAnalysis={() => setActiveView("analysis")}
              onOpenBrief={() => setActiveView("brief")}
              questions={workspace.questions}
            />
          )}
          {activeView === "review" && (
            <HumanReviewPage
              analysis={workspace.analysis}
              checklist={workspace.reviewChecklist}
              onChecklistChange={handleReviewChecklistChange}
              onConfirm={handleConfirmBrief}
              onEditBrief={() => setActiveView("brief")}
              onOpenAnalysis={() => setActiveView("analysis")}
              brief={workspace.brief}
              deliverables={workspace.deliverables}
              questions={workspace.questions}
              clarificationAnswers={workspace.clarificationAnswers}
            />
          )}
          {activeView === "confirmed" && (
            <ConfirmedBriefPage
              analysis={workspace.analysis}
              brief={workspace.brief}
              clarificationAnswers={workspace.clarificationAnswers}
              deliverables={workspace.deliverables}
              isAccountProject={Boolean(authSession)}
              onManageProjects={() => setActiveView("saved")}
              onEdit={handleEditConfirmedBrief}
              reviewStatus={workspace.reviewStatus}
            />
          )}
          {activeView === "saved" && (
            <SavedBriefsPage
              account={authSession?.user || null}
              authBusy={authBusy}
              authError={authError}
              briefs={savedBriefs}
              onAuthenticate={handleAuthenticate}
              onDelete={handleDeleteSavedBrief}
              onEdit={handleOpenSavedBrief}
              onImportLocalBrief={handleImportLocalBrief}
              onLogout={handleLogout}
              onRevokeShare={handleRevokeProjectShare}
              onShare={handleShareProject}
              onStartAnalysis={() => setActiveView("analysis")}
            />
          )}
        </div>
      </AppShell>
      <div aria-live="polite" className="br-live-notice" role="status">
        {notice}
      </div>
    </div>
  );
}

export default App;
