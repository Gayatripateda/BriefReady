import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { downloadProjectBrief } from "../../services/briefExport.js";
import { isExampleRequest } from "../analysis/sampleData.js";
import AccountPanel from "./AccountPanel.jsx";

function formatUpdatedAt(value, source) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? source === "device"
      ? "On this device"
      : "Saved to account"
    : `${source === "device" ? "On this device · " : ""}Updated ${date.toLocaleDateString()}`;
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

function SavedBriefsPage({
  account,
  authBusy,
  authError,
  briefs,
  onAuthenticate,
  onDelete,
  onEdit,
  onImportLocalBrief,
  onLogout,
  onRevokeShare,
  onShare,
  onStartAnalysis,
}) {
  const [shareLinks, setShareLinks] = useState({});
  const [actionError, setActionError] = useState("");

  async function handleShare(id) {
    setActionError("");
    try {
      const link = await onShare(id);
      setShareLinks((current) => ({ ...current, [id]: link }));
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "The share link could not be created.",
      );
    }
  }

  async function handleRevokeShare(id) {
    setActionError("");
    try {
      await onRevokeShare(id);
      setShareLinks((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "The share link could not be revoked.",
      );
    }
  }

  return (
    <div className="br-page">
      <header className="br-page-heading">
        <div>
          <p className="br-eyebrow">PROJECT WORKSPACE / SAVED BRIEFS</p>
          <h1>Your project briefs.</h1>
          <p className="br-page-description">
            Sign in to sync projects across devices. Guest projects remain in
            this browser.
          </p>
        </div>
        <span className="br-page-icon">
          <Icon name="fileText" size={19} />
        </span>
      </header>

      <AccountPanel
        account={account}
        authBusy={authBusy}
        authError={authError}
        onAuthenticate={onAuthenticate}
        onLogout={onLogout}
      />

      {actionError && (
        <p className="br-storage-error" role="alert">
          {actionError}
        </p>
      )}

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
            const isExample = isExampleRequest(workspace.requestText);
            const importedProjectExists = savedBrief.importedProjectId
              ? briefs.some(
                  (item) =>
                    item.source === "account" &&
                    item.id === savedBrief.importedProjectId,
                )
              : false;

            return (
              <article className="br-saved-card" key={savedBrief.id}>
                <div className="br-saved-card-header">
                  <span
                    className={`br-saved-status ${isConfirmed ? "is-confirmed" : ""}`}
                  >
                    {isConfirmed ? "Confirmed" : "Draft"}
                  </span>
                  <span>{formatUpdatedAt(savedBrief.updatedAt, savedBrief.source)}</span>
                </div>
                <h2>{savedBrief.title}</h2>
                {isExample && (
                  <span className="br-saved-status">
                    Example project · demo content
                  </span>
                )}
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
                    onClick={() => downloadProjectBrief(savedBrief)}
                    variant="secondary"
                  >
                    Download
                  </Button>
                  {savedBrief.source === "account" && (
                    <>
                      <Button
                        onClick={() => handleShare(savedBrief.id)}
                        variant="secondary"
                      >
                        {savedBrief.shareEnabled ? "Create new share link" : "Create share link"}
                      </Button>
                      {savedBrief.shareEnabled && (
                        <Button
                          onClick={() => handleRevokeShare(savedBrief.id)}
                          variant="ghost"
                        >
                          Revoke share link
                        </Button>
                      )}
                    </>
                  )}
                  {savedBrief.source === "device" && account && (
                    importedProjectExists ? (
                      <span className="br-save-hint">Imported to account</span>
                    ) : (
                      <Button
                        onClick={() => onImportLocalBrief(savedBrief)}
                        variant="secondary"
                      >
                        Add to account
                      </Button>
                    )
                  )}
                  <Button
                    aria-label={`Remove ${savedBrief.title}`}
                    className="br-saved-remove"
                    onClick={() => onDelete(savedBrief)}
                    variant="ghost"
                  >
                    Remove
                  </Button>
                </div>
                {shareLinks[savedBrief.id] && (
                  <div className="br-share-link">
                    <p>
                      Anyone with this link can view the brief. It does not
                      include the original request, analysis evidence, or answers.
                    </p>
                    <a href={shareLinks[savedBrief.id]}>
                      {shareLinks[savedBrief.id]}
                    </a>
                    <CopyButton
                      label="Copy share link"
                      text={shareLinks[savedBrief.id]}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default SavedBriefsPage;
