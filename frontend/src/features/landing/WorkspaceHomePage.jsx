import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { isExampleRequest } from "../analysis/sampleData.js";

function getProjectProgress(project) {
  const projectWorkspace = project.workspace;
  const hasAnalysis = Boolean(projectWorkspace.analysis);
  const hasUnansweredQuestions = projectWorkspace.questions.some(
    (question) =>
      !question.historyOnly &&
      !question.resolved &&
      !question.answer.trim(),
  );

  if (!hasAnalysis) {
    return {
      label: "Needs analysis",
      destination: "analysis",
      description: "Start by analyzing the original request.",
      attention: false,
    };
  }
  if (projectWorkspace.reviewStatus === "confirmed") {
    return {
      label: "Confirmed",
      destination: "confirmed",
      description: "The brief has been reviewed and confirmed.",
      attention: false,
    };
  }
  if (hasUnansweredQuestions) {
    return {
      label: "Awaiting clarification",
      destination: "questions",
      description: "Answer open questions to keep the project moving.",
      attention: true,
    };
  }
  return {
    label: "Ready for review",
    destination: "review",
    description: "Review the requirements and project brief.",
    attention: true,
  };
}

function formatActivity(updatedAt, source) {
  if (!updatedAt) {
    return "In progress now";
  }
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) {
    return source === "device" ? "Saved on this device" : "Saved to account";
  }
  return `Last active ${new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)}`;
}

function ProjectRow({ project, onResume }) {
  const progress = getProjectProgress(project);
  return (
    <article
      className={`br-workspace-project ${progress.attention ? "has-attention" : ""}`}
    >
      <div className="br-workspace-project-main">
        <div className="br-workspace-project-title">
          <h3>{project.title || project.workspace.brief.projectName || "Untitled project"}</h3>
          <span className="br-workspace-project-status">
            {progress.attention && <span aria-hidden="true" />}
            {progress.label}
          </span>
        </div>
        <p>{progress.description}</p>
        <small>
          {project.isActive
            ? "In progress now"
            : formatActivity(project.updatedAt, project.source)}
        </small>
      </div>
      <Button
        className="br-workspace-project-action"
        onClick={() => onResume(project, progress.destination)}
        variant={progress.attention ? "primary" : "secondary"}
      >
        {progress.label === "Confirmed" ? "View brief" : "Continue"}
        <Icon name="arrowRight" size={15} />
      </Button>
    </article>
  );
}

function WorkspaceHomePage({
  accountEmail,
  accountProjectsLoaded = true,
  authError,
  authBusy,
  onNavigate,
  onNewProject,
  onResumeProject,
  projects,
  workspace,
}) {
  const activeIsExample = isExampleRequest(workspace.requestText);
  const hasActiveProject =
    !activeIsExample &&
    (workspace.requestText.trim().length > 0 ||
      Boolean(workspace.analysis) ||
      Boolean(workspace.savedBriefId));
  const savedProjects = projects
    .filter((project) => !isExampleRequest(project.workspace.requestText))
    .map((project) =>
      project.id === workspace.savedBriefId
        ? {
            ...project,
            title: workspace.brief.projectName || project.title,
            workspace,
            isActive: true,
          }
        : project,
    );
  const representedProjectIds = new Set(
    savedProjects.map((project) => project.id),
  );
  const activeAlreadyListed =
    workspace.savedBriefId && representedProjectIds.has(workspace.savedBriefId);
  const showActiveProject = hasActiveProject && !activeAlreadyListed;
  const accountProjectsUnavailable =
    Boolean(accountEmail) && Boolean(authError) && !accountProjectsLoaded;
  const showFirstTime =
    savedProjects.length === 0 &&
    !showActiveProject &&
    !authBusy &&
    !accountProjectsUnavailable;
  const showProjects = savedProjects.length > 0 || showActiveProject;

  return (
    <div className="br-page br-workspace-home">
      {showFirstTime ? (
        <header className="br-workspace-welcome">
          <p className="br-eyebrow">
            {accountEmail ? "YOUR BRIEFREADY WORKSPACE" : "WELCOME TO BRIEFREADY"}
          </p>
          <h1>Turn a client request into a clear plan.</h1>
          <p>
            BriefReady helps you analyze what a client said, clarify what is
            missing, and review a build-ready brief before work begins.
          </p>
          <ol aria-label="Project workflow" className="br-first-project-flow">
            {["Analyze", "Clarify", "Review"].map((step, index) => (
              <li key={step}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{step}</strong>
                {index < 2 && <Icon name="arrowRight" size={14} />}
              </li>
            ))}
          </ol>
          <Button
            className="br-primary-button"
            onClick={onNewProject}
            size="large"
          >
            <Icon name="sparkles" size={17} />
            Start a new project
          </Button>
          <p className="br-workspace-next-step">
            First, paste or describe the client&apos;s request. We&apos;ll guide
            you through the rest.
          </p>
        </header>
      ) : (
        <header className="br-workspace-heading">
          <div>
            <p className="br-eyebrow">
              {accountEmail ? "YOUR BRIEFREADY WORKSPACE" : "GUEST WORKSPACE"}
            </p>
            <h1>Good to have you back.</h1>
            <p>
              Pick up where you left off, or start a new project.
            </p>
          </div>
          <Button
            className="br-primary-button"
            onClick={onNewProject}
          >
            <Icon name="sparkles" size={16} />
            Start a new project
          </Button>
        </header>
      )}

      {showActiveProject && (
        <section aria-labelledby="continue-working-title" className="br-home-section">
          <div className="br-home-section-heading">
            <div>
              <p className="br-eyebrow">ACTIVE WORKSPACE</p>
              <h2 id="continue-working-title">Continue working</h2>
            </div>
          </div>
          <ProjectRow
            onResume={(_, destination) => onNavigate(destination)}
            project={{
              id: workspace.savedBriefId || "active-workspace",
              title: workspace.brief.projectName || "Untitled project",
              updatedAt: "",
              source: accountEmail ? "account" : "device",
              workspace,
            }}
          />
        </section>
      )}

      {savedProjects.length > 0 && (
        <section aria-labelledby="projects-title" className="br-home-section">
          <div className="br-home-section-heading">
            <div>
              <p className="br-eyebrow">
                {accountEmail ? "SAVED TO YOUR ACCOUNT" : "SAVED ON THIS DEVICE"}
              </p>
              <h2 id="projects-title">
                {showActiveProject ? "Your projects" : "Continue working"}
              </h2>
            </div>
            <Button onClick={() => onNavigate("saved")} variant="ghost">
              Manage projects
            </Button>
          </div>
          <div className="br-workspace-project-list">
            {savedProjects.map((project) => (
              <ProjectRow
                key={`${project.source}:${project.id}`}
                onResume={onResumeProject}
                project={project}
              />
            ))}
          </div>
        </section>
      )}

      {activeIsExample && (
        <aside className="br-home-example-note" role="note">
          <span className="br-home-example-icon">
            <Icon name="help" size={16} />
          </span>
          <p>
            <strong>Example content is separate from your projects.</strong>{" "}
            Start a new project to replace it with a real client request.
          </p>
        </aside>
      )}

      {authBusy && !showProjects && (
        <p className="br-home-loading" role="status">
          Loading your saved projects...
        </p>
      )}

      {accountProjectsUnavailable && (
        <p className="br-home-loading" role="status">
          Saved projects could not be loaded. Your project list will appear
          once the account connection is available.
        </p>
      )}

      {!showFirstTime && !showProjects && !activeIsExample && (
        <section className="br-home-empty">
          <h2>No projects to continue</h2>
          <p>
            Start a project with a client request, then return here to pick up
            open clarifications and reviews.
          </p>
          <Button onClick={onNewProject} variant="secondary">
            Start a new project
          </Button>
        </section>
      )}
    </div>
  );
}

export default WorkspaceHomePage;
