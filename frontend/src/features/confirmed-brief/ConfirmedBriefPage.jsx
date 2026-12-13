import { Button } from "../../components/ui/Button.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

function ConfirmedBriefPage({
  analysis,
  brief,
  clarificationAnswers = [],
  deliverables,
  onEdit,
  onManageProjects,
  isAccountProject,
  reviewStatus,
}) {
  if (!analysis || reviewStatus !== "confirmed") {
    return (
      <div className="br-page">
        <header className="br-page-heading">
          <div>
            <p className="br-eyebrow">PROJECT WORKSPACE / CONFIRMED BRIEF</p>
            <h1>Your confirmed project plan.</h1>
          </div>
        </header>
        <section className="br-empty-panel">
          <h2>No confirmed brief yet</h2>
          <p>Complete analysis and human review before confirming a brief.</p>
        </section>
      </div>
    );
  }

  const copyText = [
    `Project: ${brief.projectName}`,
    `Client: ${brief.client}`,
    `Objective: ${brief.objective}`,
    `Audience: ${brief.audience}`,
    `Scope:\n${brief.scope}`,
    `Experience: ${brief.experience}`,
    `Timeline: ${brief.timeline}`,
    `Open decisions:\n${brief.openItems}`,
    `Latest analysis — stated:\n${analysis.stated.join("\n")}`,
    `Latest analysis — unclear:\n${analysis.unclear.join("\n")}`,
    `Latest analysis — to be confirmed:\n${analysis.to_be_confirmed.join("\n")}`,
    `Client clarification answers:\n${clarificationAnswers
      .map((item) => `Q: ${item.question}\nA: ${item.answer}`)
      .join("\n\n")}`,
    `Deliverables:\n${deliverables
      .map((item) => `${item.checked ? "[x]" : "[ ]"} ${item.text}`)
      .join("\n")}`,
  ].join("\n\n");

  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / CONFIRMED BRIEF</p>
          <h1>{brief.projectName || "Confirmed project brief"}</h1>
          <p className="br-page-description">
            Human-reviewed project plan.{" "}
            {isAccountProject
              ? "Saved to your account."
              : "Saved in this browser."}{" "}
            Client approval is separate from this review.
          </p>
        </div>
        <span className="br-saved-status is-confirmed">
          <Icon name="check" size={14} />
          Confirmed
        </span>
      </header>

      <section className="br-confirmed-panel">
        <div className="br-confirmed-header">
          <div>
            <p className="br-eyebrow">PROJECT OBJECTIVE</p>
            <h2>{brief.objective || "Objective not provided"}</h2>
          </div>
          <CopyButton label="Copy confirmed brief" text={copyText} />
        </div>
        <dl className="br-confirmed-fields">
          {[
            ["Client", brief.client],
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
        <div className="br-confirmed-analysis">
          <h2>Latest analysis</h2>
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
            <p>No client answers were recorded.</p>
          )}
        </div>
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
        <div className="br-panel-footer">
          <span className="br-save-hint">
            Reviewed and confirmed
          </span>
          <Button onClick={onManageProjects} variant="ghost">
            Manage saved projects
          </Button>
          <Button onClick={onEdit} variant="secondary">
            Edit and review again
          </Button>
        </div>
      </section>
    </div>
  );
}

export default ConfirmedBriefPage;
