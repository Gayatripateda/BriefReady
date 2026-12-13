import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

function LandingPage({ onNavigate, savedBriefCount, workspace }) {
  const hasAnalysis = Boolean(workspace.analysis);
  const hasActiveQuestions = workspace.questions.some(
    (question) => !question.historyOnly,
  );
  const continueView = !hasAnalysis
    ? "analysis"
    : workspace.reviewStatus === "confirmed"
      ? "confirmed"
      : hasActiveQuestions
        ? "questions"
        : "review";
  const continueLabel =
    continueView === "confirmed" ? "View confirmed brief" : "Continue workflow";

  return (
    <div className="br-page br-home-page">
      <header className="br-home-hero">
        <p className="br-eyebrow">BRIEFREADY / PROJECT WORKSPACE</p>
        <h1>Turn a client idea into a brief everyone can trust.</h1>
        <p>
          Start with the client&apos;s words, clarify what is missing, and review
          the plan before you confirm it.
        </p>
        <div className="br-home-actions">
          <Button
            className="br-primary-button"
            onClick={() => onNavigate("analysis")}
          >
            <Icon name="sparkles" size={16} />
            Start an analysis
          </Button>
          <Button
            onClick={() => onNavigate("saved")}
            variant="secondary"
          >
            <Icon name="fileText" size={16} />
            Saved briefs ({savedBriefCount})
          </Button>
        </div>
      </header>

      <section aria-label="BriefReady workflow" className="br-workflow-steps">
        {[
          ["01", "Submit", "Add the original request."],
          ["02", "Clarify", "Capture client answers and reanalyze."],
          ["03", "Review", "Check requirements and edit the brief."],
          ["04", "Confirm", "Save an approved project brief."],
        ].map(([number, title, description]) => (
          <article className="br-workflow-step" key={number}>
            <span>{number}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>

      <section className="br-home-current">
        <div>
          <p className="br-eyebrow">CURRENT WORKSPACE</p>
          <h2>{workspace.brief.projectName || "Untitled project"}</h2>
          <p>
            {workspace.reviewStatus === "confirmed"
              ? "The latest analysis and client answers are saved in your confirmed brief."
              : hasAnalysis
                ? hasActiveQuestions
                  ? "Backend analysis is saved. Continue with client clarifications."
                  : "Analysis is saved with no outstanding questions. Continue to human review."
                : "This browser has a request draft. No AI analysis is shown until the backend returns one."}
          </p>
        </div>
        <Button
          onClick={() =>
            onNavigate(continueView)
          }
          variant="secondary"
        >
          {hasAnalysis ? continueLabel : "Continue request"}
        </Button>
      </section>
    </div>
  );
}

export default LandingPage;
