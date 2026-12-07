import { useEffect, useRef, useState } from "react";
import AppShell from "./components/layout/AppShell.jsx";
import AnalysisPage from "./features/analysis/AnalysisPage.jsx";
import ConfirmedBriefPage from "./features/confirmed-brief/ConfirmedBriefPage.jsx";
import { sampleRequest } from "./features/analysis/sampleData.js";
import ClarificationPage from "./features/clarifications/ClarificationPage.jsx";
import HumanReviewPage from "./features/review/HumanReviewPage.jsx";
import LandingPage from "./features/landing/LandingPage.jsx";
import ProjectBriefPage from "./features/project-brief/ProjectBriefPage.jsx";
import SavedBriefsPage from "./features/saved-briefs/SavedBriefsPage.jsx";
import {
  getWorkspaceStorageError,
  readWorkspace,
  saveWorkspace,
} from "./services/workspaceStorage.js";
import {
  readSavedBriefs,
  removeSavedBrief,
  saveBriefSnapshot,
} from "./services/savedBriefsStorage.js";
import { analyzeProjectRequest } from "./services/aiApi.js";
import { mapAnalysisToWorkspace } from "./services/analysisMapping.js";
import { normalizeClarificationAnswers } from "./services/clarificationAnswers.js";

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
  const [workspace, setWorkspace] = useState(restoredWorkspace.workspace);
  const [savedBriefs, setSavedBriefs] = useState(restoredSavedBriefs.briefs);
  const [activeView, setActiveView] = useState("home");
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

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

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

  async function runAnalysis(requestText, mode) {
    if (analysisState.status === "loading") {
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
    if (request.length > 4000) {
      setAnalysisState({
        status: "error",
        message:
          "The original request and clarification answers must fit within 4,000 characters.",
      });
      return;
    }

    const runId = analysisRunId.current + 1;
    analysisRunId.current = runId;
    setAnalysisState({ status: "loading", message: "", mode });

    try {
      const analysis = await analyzeProjectRequest(request);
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
    }
  }

  async function handleAnalyzeRequest(event) {
    event.preventDefault();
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
    const requestWithClarifications = [
      workspaceRef.current.requestText.trim(),
      "Client-provided clarification answers:",
      clarificationText,
    ].join("\n\n");
    await runAnalysis(requestWithClarifications, "reanalyze");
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

  function handleSaveWorkspace() {
    if (persistWorkspace(workspaceRef.current)) {
      showNotice("Workspace saved in this browser.");
    }
  }

  function handleSaveBrief() {
    try {
      const result = saveBriefSnapshot(workspaceRef.current);
      setSavedBriefs(result.briefs);
      updateWorkspace({ savedBriefId: result.id });
      showNotice("Brief saved in this browser.");
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "The brief could not be saved.",
      );
    }
  }

  function handleDeleteSavedBrief(id) {
    try {
      setSavedBriefs(removeSavedBrief(id));
      if (workspaceRef.current.savedBriefId === id) {
        updateWorkspace({ savedBriefId: "" });
      }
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
      });
    }

    updateWorkspace({
      questions: workspaceRef.current.questions.map((question) =>
        question.id === id ? { ...question, answer } : question,
      ),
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

  function handleConfirmBrief() {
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
      const result = saveBriefSnapshot(confirmedWorkspace);
      setSavedBriefs(result.briefs);
      updateWorkspace({ ...confirmedWorkspace, savedBriefId: result.id });
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : "The confirmed brief could not be saved.",
      );
      return;
    }
    setActiveView("confirmed");
    showNotice("Brief confirmed and saved in this browser.");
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
          ? { ...question, resolved: !question.resolved }
          : question,
      ),
      reviewStatus: "draft",
      reviewChecklist: emptyReviewChecklist(),
      confirmedAt: null,
    });
  }

  return (
    <div className="app-root" data-theme={theme}>
      <AppShell
        activeView={activeView}
        projectName={workspace.brief.projectName}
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
          {activeView === "home" && (
            <LandingPage
              onNavigate={setActiveView}
              savedBriefCount={savedBriefs.length}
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
              onRequestChange={handleRequestChange}
              onResetAnalysis={() =>
                setAnalysisState({
                  status: workspaceRef.current.analysis ? "success" : "idle",
                  message: "",
                })
              }
              requestText={workspace.requestText}
            />
          )}
          {activeView === "brief" && (
            <ProjectBriefPage
              analysisResult={workspace.analysis}
              brief={workspace.brief}
              deliverables={workspace.deliverables}
              onBriefChange={handleBriefChange}
              onSave={handleSaveWorkspace}
              onSaveBrief={handleSaveBrief}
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
              brief={workspace.brief}
              deliverables={workspace.deliverables}
              clarificationAnswers={workspace.clarificationAnswers}
            />
          )}
          {activeView === "confirmed" && (
            <ConfirmedBriefPage
              analysis={workspace.analysis}
              brief={workspace.brief}
              clarificationAnswers={workspace.clarificationAnswers}
              deliverables={workspace.deliverables}
              onEdit={handleEditConfirmedBrief}
              reviewStatus={workspace.reviewStatus}
            />
          )}
          {activeView === "saved" && (
            <SavedBriefsPage
              briefs={savedBriefs}
              onDelete={handleDeleteSavedBrief}
              onEdit={handleOpenSavedBrief}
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
