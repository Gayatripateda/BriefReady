import { Button } from "../../components/ui/Button.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

function formatUpdatedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Saved locally"
    : `Updated ${date.toLocaleDateString()}`;
}

function briefCopyText(workspace) {
  const brief = workspace.brief;
  const sections = [
    ["Project name", brief.projectName],
    ["Client", brief.client],
    ["Objective", brief.objective],
    ["Target audience", brief.audience],
    ["Scope", brief.scope],
    ["Experience", brief.experience],
    ["Timeline", brief.timeline],
    ["Open decisions", brief.openItems],
    ...(workspace.analysis
      ? [
          ["Latest analysis — stated", workspace.analysis.stated.join("\n")],
          ["Latest analysis — unclear", workspace.analysis.unclear.join("\n")],
          [
            "Latest analysis — to be confirmed",
            workspace.analysis.to_be_confirmed.join("\n"),
          ],
        ]
      : []),
    [
      "Client clarification answers",
      (workspace.clarificationAnswers || [])
        .map((item) => `Q: ${item.question}\nA: ${item.answer}`)
        .join("\n\n"),
    ],
    [
      "Deliverables",
      workspace.deliverables
        .map((item) => `${item.checked ? "[x]" : "[ ]"} ${item.text}`)
        .join("\n"),
    ],
  ];
  return sections.map(([title, value]) => `${title}\n${value}`).join("\n\n");
}

function SavedBriefsPage({ briefs, onDelete, onEdit, onStartAnalysis }) {
  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / SAVED BRIEFS</p>
          <h1>Your project briefs.</h1>
          <p className="br-page-description">
            Saved briefs stay in this browser and can be reopened or copied.
          </p>
        </div>
        <span className="br-page-icon">
          <Icon name="fileText" size={19} />
        </span>
      </header>

      {briefs.length === 0 ? (
        <section className="br-empty-panel">
          <span className="br-empty-icon">
            <Icon name="fileText" size={21} />
          </span>
          <h2>No saved briefs yet</h2>
          <p>
            Save a draft or confirmed brief from the Project Brief page to find
            it here.
          </p>
          <Button
            className="br-primary-button"
            onClick={onStartAnalysis}
          >
            Start an analysis
          </Button>
        </section>
      ) : (
        <div className="br-saved-grid">
          {briefs.map((savedBrief) => {
            const { workspace } = savedBrief;
            const completed = workspace.deliverables.filter(
              (item) => item.checked,
            ).length;
            const isConfirmed = workspace.reviewStatus === "confirmed";

            return (
              <article className="br-saved-card" key={savedBrief.id}>
                <div className="br-saved-card-header">
                  <span
                    className={`br-saved-status ${isConfirmed ? "is-confirmed" : ""}`}
                  >
                    {isConfirmed ? "Confirmed" : "Draft"}
                  </span>
                  <span>{formatUpdatedAt(savedBrief.updatedAt)}</span>
                </div>
                <h2>{savedBrief.title}</h2>
                <p className="br-saved-objective">
                  {workspace.brief.objective || "No objective has been added."}
                </p>
                <div className="br-saved-meta">
                  <span>
                    {workspace.deliverables.length} deliverables
                  </span>
                  <span>
                    {completed} complete
                  </span>
                </div>
                <div className="br-saved-actions">
                  <Button
                    className="br-primary-button"
                    onClick={() => onEdit(savedBrief)}
                  >
                    Edit
                  </Button>
                  <CopyButton
                    label="Copy brief"
                    text={briefCopyText(workspace)}
                  />
                  <Button
                    aria-label={`Remove ${savedBrief.title}`}
                    className="br-saved-remove"
                    onClick={() => onDelete(savedBrief.id)}
                    variant="ghost"
                  >
                    Remove
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default SavedBriefsPage;
