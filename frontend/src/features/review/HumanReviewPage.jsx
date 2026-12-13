import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

const sections = [
  {
    id: "requirements",
    title: "Requirements",
    description: "The stated, unclear, and unconfirmed items match the request.",
  },
  {
    id: "brief",
    title: "Project brief",
    description: "The objective, audience, scope, and timeline are reviewed.",
  },
  {
    id: "deliverables",
    title: "Deliverables",
    description: "The checklist is complete and reflects the agreed scope.",
  },
  {
    id: "questions",
    title: "Clarifications",
    description: "Answers and remaining open questions are accurate.",
  },
];

function HumanReviewPage({
  analysis,
  brief,
  checklist,
  clarificationAnswers,
  questions = [],
  deliverables,
  onChecklistChange,
  onConfirm,
  onEditBrief,
  onOpenAnalysis,
}) {
  if (!analysis) {
    return (
      <div className="br-page">
        <header className="br-page-heading">
          <div>
            <p className="br-eyebrow">PROJECT WORKSPACE / HUMAN REVIEW</p>
            <h1>Review before you confirm.</h1>
          </div>
        </header>
        <section className="br-empty-panel">
          <h2>Analysis required</h2>
          <p>Submit a request and review its returned analysis first.</p>
        </section>
      </div>
    );
  }

  const canConfirm = sections.every((section) => checklist[section.id]);
  const unansweredQuestions = questions.filter(
    (question) => !question.historyOnly && !question.answer?.trim(),
  );

  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / HUMAN REVIEW</p>
          <h1>Review before you confirm.</h1>
          <p className="br-page-description">
            AI output is a draft. Check each section and edit the brief before
            confirming it.
          </p>
        </div>
        <span className="br-page-icon">
          <Icon name="check" size={19} />
        </span>
      </header>

      <section className="br-review-summary">
        <div className="br-review-source-note">
          <div>
            <strong>AI-generated findings need human review.</strong>
            <p className="br-review-source-copy">
              Compare stated, unclear and unconfirmed items with the original
              request and its quoted evidence.
            </p>
          </div>
          <Button onClick={onOpenAnalysis} variant="secondary">
            Review source evidence
          </Button>
        </div>
        <h2>{analysis.project_brief.project_name || "Project analysis"}</h2>
        <p>{analysis.project_brief.objective || "No objective was returned."}</p>
        <div className="br-review-columns">
          {[
            ["Stated", analysis.stated],
            ["Unclear", analysis.unclear],
            ["To be confirmed", analysis.to_be_confirmed],
          ].map(([title, items]) => (
            <div className="br-review-column" key={title}>
              <h3>{title}</h3>
              {items.length ? (
                <ul>
                  {items.map((item, index) => (
                    <li key={`${title}-${index}`}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p>No items returned.</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="br-content-panel br-review-details">
        <div className="br-panel-heading">
          <div>
            <h2>Current project plan</h2>
            <p>Review the edited brief, deliverables, and recorded client answers.</p>
          </div>
        </div>
        <dl className="br-confirmed-fields">
          {[
            ["Project name", brief.projectName],
            ["Client", brief.client],
            ["Objective", brief.objective],
            ["Target audience", brief.audience],
            ["Scope", brief.scope],
            ["Experience", brief.experience],
            ["Timeline", brief.timeline],
            ["Open decisions", brief.openItems],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || "Not specified"}</dd>
            </div>
          ))}
        </dl>
        <div className="br-confirmed-deliverables">
          <h2>Deliverables</h2>
          {deliverables.length ? (
            <ul>
              {deliverables.map((item) => (
                <li key={item.id}>
                  <span aria-hidden="true">{item.checked ? "✓" : "○"}</span>
                  {item.text}
                </li>
              ))}
            </ul>
          ) : (
            <p>No deliverables were returned.</p>
          )}
        </div>
        <div className="br-clarification-records">
          <h2>Client clarification answers</h2>
          {clarificationAnswers.length ? (
            clarificationAnswers.map((item, index) => (
              <article className="br-clarification-record" key={`${item.question}-${index}`}>
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </article>
            ))
          ) : (
            <p>No client answers have been recorded.</p>
          )}
        </div>
        <div className="br-review-open-items">
          <h2>
            Unanswered clarifications
            <span>{unansweredQuestions.length}</span>
          </h2>
          {unansweredQuestions.length ? (
            <ul>
              {unansweredQuestions.map((question) => (
                <li key={question.id}>
                  <strong>{question.question}</strong>
                  {question.evidence?.length ? (
                    <small>
                      Source evidence:{" "}
                      {question.evidence
                        .map((item) => `“${item.phrase}”`)
                        .join(" / ")}
                    </small>
                  ) : (
                    <small>No exact source phrase was linked to this question.</small>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>No clarification questions remain unanswered.</p>
          )}
        </div>
      </section>

      <section className="br-content-panel br-review-panel">
        <div className="br-panel-heading">
          <div>
            <h2>Human review checklist</h2>
            <p>
              Client answers and your edits are user-provided. Check them
              separately from AI findings.
            </p>
          </div>
          <Button onClick={onEditBrief} variant="secondary">
            Edit project brief
          </Button>
        </div>
        <div className="br-review-checklist">
          {sections.map((section) => (
            <label className="br-review-check" key={section.id}>
              <input
                checked={checklist[section.id]}
                onChange={(event) =>
                  onChecklistChange(section.id, event.target.checked)
                }
                type="checkbox"
              />
              <span>
                <strong>{section.title}</strong>
                <small>{section.description}</small>
              </span>
            </label>
          ))}
        </div>
        <div className="br-panel-footer">
          <span className="br-save-hint">
            {sections.filter((section) => checklist[section.id]).length} of{" "}
            {sections.length} sections reviewed
          </span>
          <Button
            className="br-primary-button"
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            Confirm brief
          </Button>
        </div>
        <p className="br-review-confirm-note">
          Confirmation records that you reviewed this plan. Unanswered items
          remain open decisions; confirmation does not mean the client has
          approved them.
        </p>
      </section>
    </div>
  );
}

export default HumanReviewPage;
