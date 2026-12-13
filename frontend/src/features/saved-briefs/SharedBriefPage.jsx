import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { getSharedBrief } from "../../services/projectsApi.js";
import { downloadProjectBrief } from "../../services/briefExport.js";

function SharedBriefPage({ shareToken }) {
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSharedBrief(shareToken)
      .then((result) => {
        if (active) {
          setBrief(result);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "This shared brief could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [shareToken]);

  return (
    <div className="app-root" data-theme="dark">
      <main className="br-shared-page">
        <header className="br-shared-header">
          <a href="/">BriefReady</a>
          <span>Shared project brief</span>
        </header>
        {error ? (
          <section className="br-empty-panel" role="alert">
            <h1>Brief unavailable</h1>
            <p>{error}</p>
          </section>
        ) : !brief ? (
          <p role="status">Loading shared brief...</p>
        ) : (
          <article className="br-shared-document">
            <header>
              <div>
                <p className="br-eyebrow">SHARED PROJECT BRIEF</p>
                <h1>{brief.title}</h1>
                <p>
                  {brief.reviewStatus === "confirmed"
                    ? "Human-reviewed and confirmed"
                    : "Draft project brief"}
                </p>
              </div>
              <Button
                className="br-primary-button"
                onClick={() => downloadProjectBrief(brief)}
              >
                Download brief
              </Button>
            </header>
            <dl className="br-confirmed-fields">
              {[
                ["Client", brief.brief.client],
                ["Objective", brief.brief.objective],
                ["Target audience", brief.brief.audience],
                ["Scope", brief.brief.scope],
                ["Experience", brief.brief.experience],
                ["Timeline", brief.brief.timeline],
                ["Open decisions", brief.brief.openItems],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "Not specified"}</dd>
                </div>
              ))}
            </dl>
            <section className="br-shared-deliverables">
              <h2>Deliverables</h2>
              {brief.deliverables.length ? (
                <ul>
                  {brief.deliverables.map((item) => (
                    <li key={item.id}>
                      {item.checked ? "[x]" : "[ ]"} {item.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No deliverables were added.</p>
              )}
            </section>
            <p className="br-shared-disclaimer">
              This link shows the brief and deliverables only. Original request
              text, analysis evidence, clarification answers, and review history
              remain private.
            </p>
          </article>
        )}
      </main>
    </div>
  );
}

export default SharedBriefPage;
