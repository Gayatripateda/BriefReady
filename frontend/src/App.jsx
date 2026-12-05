import { useEffect, useRef, useState } from "react";
import AppShell from "./components/layout/AppShell.jsx";
import AnalysisPage from "./features/analysis/AnalysisPage.jsx";
import { sampleRequest } from "./features/analysis/sampleData.js";
import ClarificationPage from "./features/clarifications/ClarificationPage.jsx";
import ProjectBriefPage from "./features/project-brief/ProjectBriefPage.jsx";
import {
  getWorkspaceStorageError,
  readWorkspace,
  saveWorkspace,
} from "./services/workspaceStorage.js";
import { analyzeProjectRequest } from "./services/aiApi.js";
import { mapAnalysisToWorkspace } from "./services/analysisMapping.js";

const THEME_STORAGE_KEY = "briefready-theme";
const THEME_STORAGE_ERROR_NAMES = ["SecurityError", "QuotaExceededError"];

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
  const [workspace, setWorkspace] = useState(restoredWorkspace.workspace);
  const [activeView, setActiveView] = useState("analysis");
  const [theme, setTheme] = useState(getSavedTheme);
  const [notice, setNotice] = useState("");
  const [analysisState, setAnalysisState] = useState({
    status: restoredWorkspace.workspace.analysis ? "success" : "idle",
    message: "",
  });
  const [storageError, setStorageError] = useState(restoredWorkspace.error);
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
    });
  }

  function handleRequestChange(value) {
    analysisRunId.current += 1;
    updateWorkspace({ requestText: value, analysis: null });
    setAnalysisState({ status: "idle" });
  }

  async function handleAnalyzeRequest(event) {
    event.preventDefault();
    if (analysisState.status === "loading") {
      return;
    }

    const requestText = workspaceRef.current.requestText.trim();
    if (!requestText) {
      setAnalysisState({
        status: "empty",
        message: "Add a client request before starting an analysis.",
      });
      return;
    }

    const runId = analysisRunId.current + 1;
    analysisRunId.current = runId;
    setAnalysisState({ status: "loading", message: "" });

    try {
      const analysis = await analyzeProjectRequest(requestText);
      if (runId !== analysisRunId.current) {
        return;
      }

      updateWorkspace(
        mapAnalysisToWorkspace(analysis, workspaceRef.current),
      );
      setAnalysisState({ status: "success", message: "" });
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

  function handleLoadSampleRequest() {
    analysisRunId.current += 1;
    updateWorkspace({ requestText: sampleRequest, analysis: null });
    setAnalysisState({ status: "idle" });
    showNotice("Example request loaded. No analysis was run.");
  }

  function handleClearRequest() {
    analysisRunId.current += 1;
    updateWorkspace({ requestText: "", analysis: null });
    setAnalysisState({ status: "idle" });
  }

  function handleSaveWorkspace() {
    if (persistWorkspace(workspaceRef.current)) {
      showNotice("Workspace saved in this browser.");
    }
  }

  function handleToggleDeliverable(id) {
    updateWorkspace({
      deliverables: workspaceRef.current.deliverables.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
    });
  }

  function handleToggleQuestion(id) {
    updateWorkspace({
      questions: workspaceRef.current.questions.map((question) =>
        question.id === id
          ? { ...question, resolved: !question.resolved }
          : question,
      ),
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
              onToggleDeliverable={handleToggleDeliverable}
            />
          )}
          {activeView === "questions" && (
            <ClarificationPage
              analysisResult={workspace.analysis}
              onToggleQuestion={handleToggleQuestion}
              questions={workspace.questions}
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
