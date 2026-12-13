import { Button } from "../../components/ui/Button.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

const LEGACY_PRIORITIES = {
  "High priority": "High",
  Important: "Medium",
  "For planning": "Low",
};

function ClarificationQuestions({
  hasAnalysis,
  isLoading,
  onAnswerChange,
  questions,
  onToggle,
}) {
  const unresolved = questions.filter((question) => !question.resolved).length;
  const questionText = questions
    .map(
      (question, index) =>
        `${index + 1}. ${question.question}\n${question.context}${
          question.answer ? `\nClient answer: ${question.answer}` : ""
        }`,
    )
    .join("\n\n");

  return (
    <section className="br-content-panel">
      <div className="br-panel-heading">
        <div>
          <div className="br-section-title-line">
            <span className="br-step-number">03</span>
            <h2>Questions for your client</h2>
          </div>
          <p>
            Ask these early to prevent surprises during design and development.
          </p>
        </div>
        {questions.length > 0 && (
          <CopyButton text={questionText} label="Copy all" />
        )}
      </div>
      <div className="br-question-summary">
        <span className="br-question-summary-icon">
          <Icon name="help" size={17} />
        </span>
        <span>
          <strong>{unresolved} questions still open</strong>
          <small>Mark a question resolved when you have an answer.</small>
        </span>
      </div>
      <div className="br-question-list">
        {questions.length ? (
          questions.map((question, index) => {
            const priority =
              LEGACY_PRIORITIES[question.priority] || question.priority;
            return (
            <article
              className={`br-question-card ${question.resolved ? "is-resolved" : ""}`}
              key={question.id}
            >
              <span className="br-question-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="br-question-content">
                {priority && (
                  <span
                    className={`br-priority br-priority-${priority
                      .toLowerCase()
                      .replaceAll(" ", "-")}`}
                  >
                    {question.answer?.trim()
                      ? "Answered"
                      : `${priority} priority`}
                  </span>
                )}
                <h3>{question.question}</h3>
                <p>{question.context}</p>
                {!question.answer?.trim() && question.priorityExplanation && (
                  <p className="br-priority-explanation">
                    {question.priorityExplanation}
                  </p>
                )}
                {!question.answer?.trim() && question.impactAreas?.length > 0 && (
                  <p className="br-impact-areas">
                    Impact areas: {question.impactAreas.join(", ")}
                  </p>
                )}
                {!question.answer?.trim() && question.dependsOn?.length > 0 && (
                  <p className="br-question-dependencies">
                    Depends on:{" "}
                    {question.dependsOn
                      .map(
                        (id) =>
                          questions.find((item) => item.id === id)?.question ||
                          id,
                      )
                      .join("; ")}
                  </p>
                )}
                {question.evidence?.length ? (
                  <p className="br-evidence-link">
                    Source evidence:{" "}
                    {question.evidence
                      .map((link) => `“${link.phrase}”`)
                      .join(" / ")}
                  </p>
                ) : (
                  <p className="br-evidence-link">
                    No exact source evidence — this remains unanswered.
                  </p>
                )}
                {hasAnalysis && !question.historyOnly && (
                  <label className="br-answer-field">
                    <span>Your answer or confirmed detail</span>
                    <textarea
                      disabled={isLoading}
                      onChange={(event) =>
                        onAnswerChange(question.id, event.target.value)
                      }
                      placeholder="Record the client's answer here..."
                      rows={2}
                      value={question.answer || ""}
                    />
                  </label>
                )}
                {question.historyOnly && question.answer?.trim() && (
                  <p className="br-answer-field br-recorded-answer">
                    <span>Recorded client answer</span>
                    {question.answer}
                  </p>
                )}
                <div className="br-question-actions">
                  <Button
                    aria-pressed={question.resolved}
                    className={
                      question.resolved
                        ? "br-resolve-button is-resolved"
                        : "br-resolve-button"
                    }
                    onClick={() => onToggle(question.id)}
                    size="small"
                    disabled={isLoading}
                    variant="secondary"
                  >
                    <Icon
                      name={question.resolved ? "check" : "circle"}
                      size={14}
                    />
                    {question.resolved ? "Resolved" : "Mark resolved"}
                  </Button>
                  <CopyButton
                    text={question.question}
                    label="Copy question"
                  />
                </div>
              </div>
            </article>
            );
          })
        ) : (
          <p className="br-requirement-empty">
            No clarification questions were returned by the analysis.
          </p>
        )}
      </div>
    </section>
  );
}

function ClarificationPage({
  analysisResult,
  analysisState,
  onAnswerChange,
  onReanalyze,
  onToggleQuestion,
  questions,
}) {
  const hasAnswers = questions.some((question) => question.answer?.trim());

  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / CLARIFICATIONS</p>
          <h1>Ask the right questions.</h1>
          <p className="br-page-description">
            Get the missing details before they become project surprises.
          </p>
        </div>
        <span className="br-page-icon br-page-icon-amber">
          <Icon name="help" size={19} />
        </span>
      </header>
      {!analysisResult && (
        <section className="br-client-note" role="status">
          <span className="br-client-note-icon">
            <Icon name="help" size={17} />
          </span>
          <p>
            <strong>No API analysis is saved.</strong> The questions below are
            local sample or draft content, not analysis results.
          </p>
        </section>
      )}
      <ClarificationQuestions
        hasAnalysis={Boolean(analysisResult)}
        isLoading={analysisState?.status === "loading"}
        onAnswerChange={onAnswerChange}
        onToggle={onToggleQuestion}
        questions={questions}
      />
      {analysisResult && (
        <section className="br-reanalysis-panel">
          <div>
            <h2>Update the analysis</h2>
            <p>
              Add client answers above, then send the original request and
              confirmed details back to the configured analysis API.
            </p>
            <p className="br-priority-explanation">
              Priorities update as answers resolve dependencies. Reanalysis can
              add follow-up questions based on the new details.
            </p>
          </div>
          {analysisState?.status === "loading" && (
            <p aria-live="polite" className="br-reanalysis-status" role="status">
              Reanalyzing with the recorded answers…
            </p>
          )}
          {analysisState?.status === "error" && (
            <p className="br-reanalysis-error" role="alert">
              Reanalysis failed: {analysisState.message}
            </p>
          )}
          <Button
            className="br-primary-button"
            disabled={!hasAnswers || analysisState?.status === "loading"}
            onClick={onReanalyze}
          >
            Reanalyze with answers
          </Button>
          {analysisState?.status === "success" &&
            analysisState.mode === "reanalyze" && (
              <p aria-live="polite" className="br-reanalysis-status" role="status">
                Updated results are available in Analyze request.
              </p>
            )}
        </section>
      )}
      <section className="br-client-note">
        <span className="br-client-note-icon">
          <Icon name="sparkles" size={17} />
        </span>
        <p>
          <strong>Good clarification builds trust.</strong> Share these as a
          conversation starter, not a checklist your client has to get
          perfectly right.
        </p>
      </section>
    </div>
  );
}

export default ClarificationPage;
