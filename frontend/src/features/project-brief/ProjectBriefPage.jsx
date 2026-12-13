import { Button } from "../../components/ui/Button.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

const briefFields = [
  { id: "projectName", label: "Project name", maxLength: 500 },
  { id: "client", label: "Client" },
  {
    id: "objective",
    label: "Project objective",
    helper: "What outcome should this project achieve?",
    multiline: true,
  },
  {
    id: "audience",
    label: "Target audience",
    helper: "Who is this being built for?",
    multiline: true,
  },
  {
    id: "scope",
    label: "Proposed scope",
    helper: "What are the main capabilities and boundaries?",
    multiline: true,
  },
  {
    id: "experience",
    label: "Experience and design",
    helper: "What should the product feel like?",
    multiline: true,
  },
  { id: "timeline", label: "Timeline", multiline: true },
  {
    id: "openItems",
    label: "Open decisions",
    helper: "Keep assumptions visible until they are confirmed.",
    multiline: true,
  },
];

function EditableBrief({
  brief,
  onChange,
  onSave,
  onSaveBrief,
  saveHint,
}) {
  const briefText = briefFields
    .map((field) => `${field.label}\n${brief[field.id]}`)
    .join("\n\n");

  return (
    <section className="br-content-panel">
      <div className="br-panel-heading">
        <div>
          <div className="br-section-title-line">
            <span className="br-step-number">01</span>
            <h2>Project brief</h2>
          </div>
          <p>
            This AI-assisted draft is yours to check against the source and
            client answers before review.
          </p>
        </div>
        <CopyButton text={briefText} label="Copy brief" />
      </div>
      <div className="br-brief-fields">
        {briefFields.map((field) => (
          <label
            className={`br-field ${field.multiline ? "br-field-wide" : ""}`}
            htmlFor={`brief-${field.id}`}
            key={field.id}
          >
            <span>{field.label}</span>
            {field.helper && <small>{field.helper}</small>}
            {field.multiline ? (
              <textarea
                id={`brief-${field.id}`}
                maxLength={field.maxLength || 4000}
                onChange={(event) => onChange(field.id, event.target.value)}
                rows={field.id === "scope" || field.id === "openItems" ? 3 : 2}
                value={brief[field.id]}
              />
            ) : (
              <input
                id={`brief-${field.id}`}
                maxLength={field.maxLength || 4000}
                onChange={(event) => onChange(field.id, event.target.value)}
                value={brief[field.id]}
              />
            )}
          </label>
        ))}
      </div>
      <div className="br-panel-footer">
        <span className="br-save-hint">
          <Icon name="check" size={15} />
          {saveHint}
        </span>
        <Button className="br-primary-button" onClick={onSave}>
          Save changes
        </Button>
        <Button onClick={onSaveBrief} variant="secondary">
          Save to saved briefs
        </Button>
      </div>
    </section>
  );
}

function DeliverablesChecklist({ deliverables, onToggle }) {
  const completed = deliverables.filter((item) => item.checked).length;
  const listText = deliverables
    .map((item) => `${item.checked ? "[x]" : "[ ]"} ${item.text}`)
    .join("\n");

  return (
    <section className="br-content-panel">
      <div className="br-panel-heading">
        <div>
          <div className="br-section-title-line">
            <span className="br-step-number">02</span>
            <h2>Deliverables checklist</h2>
          </div>
          <p>Track the outcomes that will make this project complete.</p>
        </div>
        {deliverables.length > 0 && (
          <CopyButton text={`Deliverables\n${listText}`} label="Copy list" />
        )}
      </div>
      <div
        aria-label={`${completed} of ${deliverables.length} deliverables complete`}
        className="br-progress"
        role="group"
      >
        <div className="br-progress-track">
          <span
            style={{
              width: `${
                deliverables.length
                  ? (completed / deliverables.length) * 100
                  : 0
              }%`,
            }}
          />
        </div>
        <span>
          {completed} of {deliverables.length} complete
        </span>
      </div>
      {deliverables.length ? (
        <ul className="br-deliverables-list">
          {deliverables.map((item) => (
            <li key={item.id}>
              <label className="br-check-row" htmlFor={`deliverable-${item.id}`}>
                <input
                  checked={item.checked}
                  id={`deliverable-${item.id}`}
                  onChange={() => onToggle(item.id)}
                  type="checkbox"
                />
                <span className="br-custom-checkbox" aria-hidden="true">
                  <Icon name="check" size={13} />
                </span>
                <span className={item.checked ? "is-complete" : ""}>
                  {item.text}
                </span>
              </label>
              <CopyButton text={item.text} label={`Copy ${item.text}`} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="br-requirement-empty">
          No deliverables were returned by the analysis.
        </p>
      )}
    </section>
  );
}

function ProjectBriefPage({
  analysisResult,
  brief,
  deliverables,
  onBriefChange,
  onSave,
  onSaveBrief,
  onOpenReview,
  isExample,
  saveHint = "Edits auto-save in this browser",
  onToggleDeliverable,
}) {
  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / PROJECT BRIEF</p>
          <h1>A plan everyone can follow.</h1>
          <p className="br-page-description">
            Turn the conversation into a useful, editable project plan.
          </p>
        </div>
        <span className="br-page-icon">
          <Icon name="fileText" size={19} />
        </span>
      </header>
      {(!analysisResult || isExample) && (
        <section className="br-client-note" role="status">
          <span className="br-client-note-icon">
            <Icon name="help" size={17} />
          </span>
          <p>
            {isExample && (
              <>
                <strong>Example project · demo content.</strong>{" "}
                Replace it with your client&apos;s request before starting a
                real project.{" "}
              </>
            )}
            {!analysisResult && (
              <>
                <strong>No API analysis is saved.</strong> The editable brief
                and checklist are local sample or draft content, not analysis
                results.
              </>
            )}
          </p>
        </section>
      )}
      {analysisResult && (
        <section className="br-client-note" role="note">
          <span className="br-client-note-icon">
            <Icon name="help" size={17} />
          </span>
          <p>
            <strong>Review before you rely on it.</strong> The analysis and
            suggested brief are AI-generated. Check source evidence and keep
            unanswered decisions visible; client answers and your edits are
            recorded separately.
          </p>
        </section>
      )}
      <div className="br-brief-layout">
        <EditableBrief
          brief={brief}
          onChange={onBriefChange}
          onSave={onSave}
          onSaveBrief={onSaveBrief}
          saveHint={saveHint}
        />
        <DeliverablesChecklist
          deliverables={deliverables}
          onToggle={onToggleDeliverable}
        />
      </div>
      {analysisResult && (
        <section
          aria-label="Next step"
          className="br-next-step br-next-step-panel"
        >
          <span className="br-next-step-icon">
            <Icon name="check" size={18} />
          </span>
          <span className="br-next-step-copy">
            <strong>Next, review the project with a person</strong>
            <span>Check requirements, evidence, client answers, and open decisions.</span>
          </span>
          <Button
            className="br-primary-button"
            onClick={onOpenReview}
          >
            Continue to human review
          </Button>
        </section>
      )}
    </div>
  );
}

export default ProjectBriefPage;
