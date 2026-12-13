import { Button } from "../../components/ui/Button.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { isExampleRequest } from "./sampleData.js";

const requirementCategories = [
  {
    id: "stated",
    title: "Stated",
    description: "Requirements clearly mentioned by the client",
    tone: "green",
    icon: "check",
  },
  {
    id: "unclear",
    title: "Unclear",
    description: "Requirements that need more detail",
    tone: "amber",
    icon: "help",
  },
  {
    id: "to_be_confirmed",
    title: "To be confirmed",
    description: "Important information not provided yet",
    tone: "blue",
    icon: "sliders",
  },
];

function RequirementCard({
  category,
  hasRequest,
  hasResult,
  items,
  extractedRequirements,
}) {
  const copyText = `${category.title}\n${items
    .map((item) => {
      const record = extractedRequirements.find(
        (requirement) =>
          requirement.kind === category.id && requirement.text === item,
      );
      const evidence = record?.evidence?.length
        ? `\nEvidence: ${record.evidence.map((link) => link.phrase).join(" / ")}`
        : "\nEvidence: none — unanswered or not supported by the source.";
      return `${record?.id ? `${record.id}: ` : ""}${item}${evidence}`;
    })
    .join("\n")}`;

  return (
    <article className={`br-requirement-card br-tone-${category.tone}`}>
      <div className="br-requirement-heading">
        <span className="br-requirement-icon">
          <Icon name={category.icon} size={17} />
        </span>
        <span className="br-requirement-count">
          {hasResult ? items.length : "—"}
        </span>
      </div>
      <h3>{category.title}</h3>
      <p className="br-requirement-description">{category.description}</p>
      {hasResult ? (
        items.length ? (
          <>
            <ul className="br-requirement-list">
              {items.map((item, index) => {
                const record = extractedRequirements.find(
                  (requirement) =>
                    requirement.kind === category.id &&
                    requirement.text === item,
                );
                return (
                  <li key={`${category.id}-${index}`}>
                    {record?.id && (
                      <span className="br-evidence-link">
                        Requirement ID: {record.id}
                      </span>
                    )}
                    <strong>{item}</strong>
                    {record?.evidence?.length ? (
                      <span className="br-evidence-link">
                        Source evidence:{" "}
                        {record.evidence
                          .map((link) => `“${link.phrase}”`)
                          .join(" / ")}
                      </span>
                    ) : (
                      <span className="br-evidence-link">
                        {category.id === "stated"
                          ? "No source evidence — not confirmed."
                          : "No source evidence — unanswered or ambiguous."}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="br-card-footer">
              <CopyButton
                label={`Copy ${category.title.toLowerCase()}`}
                text={copyText}
              />
            </div>
          </>
        ) : (
          <p className="br-requirement-empty">
            No items were identified in this category.
          </p>
        )
      ) : (
        <p className="br-requirement-empty">
          {hasRequest
            ? "Run analysis to see results from the backend."
            : "Add a client request to prepare for analysis."}
        </p>
      )}
    </article>
  );
}

function AnalysisStatus({ analysisState, hasRequest, onReset, onRetry }) {
  if (analysisState.status === "loading") {
    return (
      <div aria-live="polite" className="br-analysis-state" role="status">
        <span aria-hidden="true" className="br-loading-spinner" />
        <span>
          <strong>Analyzing request…</strong>
          <small>
            Gemini is reviewing the request. This can take a little while; your
            workspace remains available.
          </small>
        </span>
      </div>
    );
  }

  if (analysisState.status === "error") {
    return (
      <div aria-live="assertive" className="br-analysis-state br-state-error" role="alert">
        <Icon name="help" size={17} />
        <span>
          <strong>Analysis could not be completed</strong>
          <small>{analysisState.message}</small>
        </span>
        <Button onClick={onRetry} size="small" variant="secondary">
          {analysisState.mode === "reanalyze"
            ? "Retry reanalysis"
            : "Retry analysis"}
        </Button>
        <Button onClick={onReset} size="small" variant="secondary">
          Dismiss
        </Button>
      </div>
    );
  }

  if (analysisState.status === "empty") {
    return (
      <div aria-live="polite" className="br-analysis-state" role="status">
        <Icon name="fileText" size={18} />
        <span>
          <strong>Request needed</strong>
          <small>{analysisState.message}</small>
        </span>
      </div>
    );
  }

  if (!hasRequest) {
    return (
      <div aria-live="polite" className="br-analysis-state" role="status">
        <Icon name="fileText" size={18} />
        <span>
          <strong>Ready for a client request</strong>
          <small>Add your request or load the example to get started.</small>
        </span>
      </div>
    );
  }

  if (analysisState.status === "success") {
    return (
      <div
        aria-live="polite"
        className="br-analysis-state br-state-success"
        role="status"
      >
        <Icon name="check" size={17} />
        <span>
          <strong>Analysis complete</strong>
          <small>Results below came from the BriefReady analysis API.</small>
        </span>
      </div>
    );
  }

  return (
    <div aria-live="polite" className="br-analysis-state" role="status">
      <Icon name="fileText" size={18} />
      <span>
        <strong>No analysis yet</strong>
        <small>
          Run analysis to get results from the configured backend. No sample
          analysis is shown.
        </small>
      </span>
    </div>
  );
}

function AnalysisPage({
  analysisResult,
  analysisState,
  onAnalyze,
  onClearRequest,
  onLoadSample,
  onOpenBrief,
  onOpenQuestions,
  onRequestChange,
  onResetAnalysis,
  onRetry,
  questions,
  requestText,
}) {
  const hasRequest = Boolean(requestText.trim());
  const hasUnansweredQuestions = Boolean(
    analysisResult &&
      questions.some(
        (question) =>
          !question.historyOnly && !question.answer?.trim(),
      ),
  );
  const nextStepLabel = hasUnansweredQuestions
    ? "Next, clarify unanswered questions"
    : "Next, shape the project brief";
  const nextStepDescription = hasUnansweredQuestions
    ? "Review the open questions and record the client's answers."
    : "Capture the goal, scope, deliverables, and open decisions.";

  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / NEW ANALYSIS</p>
          <h1>Make the brief clear.</h1>
          <p className="br-page-description">
            Turn a client request into clear, actionable project requirements.
          </p>
        </div>
        <span className="br-sample-pill">
          <span aria-hidden="true" />
          API analysis
        </span>
      </header>

      <section className="br-request-panel">
        <div className="br-section-intro">
          <span className="br-step-number">01</span>
          <div>
            <h2>Start with the original request</h2>
            <p>Your original request is the source for requirement evidence.</p>
            {isExampleRequest(requestText) && (
              <p className="br-example-label">
                Example project · demo content. Replace this request with your
                client&apos;s words before starting a real project.
              </p>
            )}
          </div>
          {hasRequest && <CopyButton text={requestText} label="Copy request" />}
        </div>
        <form className="br-request-form" onSubmit={onAnalyze}>
          <label className="br-sr-only" htmlFor="client-request">
            Client project request
          </label>
          <textarea
            disabled={analysisState.status === "loading"}
            id="client-request"
            maxLength={4000}
            onChange={(event) => onRequestChange(event.target.value)}
            placeholder="Paste the client's project request here..."
            rows={5}
            value={requestText}
          />
          <div className="br-request-actions">
            <span className="br-character-count">
              {requestText.length.toLocaleString()} / 4,000 characters
            </span>
            <div className="br-request-buttons">
              <Button
                className="br-secondary-button"
                disabled={analysisState.status === "loading"}
                onClick={onLoadSample}
                type="button"
              >
                <Icon name="fileText" size={15} />
                Load sample request
              </Button>
              <Button
                className="br-clear-button"
                disabled={!requestText || analysisState.status === "loading"}
                onClick={onClearRequest}
                type="button"
                variant="ghost"
              >
                Clear
              </Button>
              <Button
                className="br-primary-button"
                disabled={analysisState.status === "loading"}
                type="submit"
              >
                {analysisState.status === "loading" ? (
                  <>
                    <span aria-hidden="true" className="br-loading-spinner" />
                    Analyzing…
                  </>
                ) : (
                  <>
                    <Icon name="sparkles" size={16} />
                    Analyze request
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
        <p className="br-request-guidance">
          Describe the client&apos;s goals and constraints in their own words.
          BriefReady will separate stated details from uncertainties and quote
          the source phrases behind its findings.
        </p>
        <div className="br-preview-note">
          <Icon name="help" size={15} />
          <span>
            The sample only fills the request field. Analysis sends the request
            to the backend configured by VITE_API_BASE_URL.
          </span>
        </div>
      </section>

      <section className="br-analysis-section">
        <div className="br-section-heading">
          <div>
            <div className="br-section-title-line">
              <span className="br-step-number">02</span>
              <h2>Requirement analysis</h2>
            </div>
            <p>
              Treat these as AI-generated findings to verify against the quoted
              source evidence before using them in your brief.
            </p>
          </div>
          <span className="br-demo-badge">BACKEND ANALYSIS</span>
        </div>
        <AnalysisStatus
          analysisState={analysisState}
          hasRequest={hasRequest}
          onReset={onResetAnalysis}
          onRetry={onRetry}
        />
        <div className="br-requirements-grid">
          {requirementCategories.map((category) => (
            <RequirementCard
              category={category}
              extractedRequirements={
                analysisResult?.extracted_requirements || []
              }
              hasRequest={hasRequest}
              hasResult={Boolean(analysisResult)}
              items={analysisResult ? analysisResult[category.id] : []}
              key={category.id}
            />
          ))}
        </div>
      </section>

      {analysisResult && (
        <button
          className="br-next-step"
          onClick={hasUnansweredQuestions ? onOpenQuestions : onOpenBrief}
          type="button"
        >
          <span className="br-next-step-icon">
            <Icon name="fileText" size={18} />
          </span>
          <span className="br-next-step-copy">
            <strong>{nextStepLabel}</strong>
            <span>{nextStepDescription}</span>
          </span>
          <Icon name="arrowUpRight" size={17} />
        </button>
      )}
    </div>
  );
}

export default AnalysisPage;
