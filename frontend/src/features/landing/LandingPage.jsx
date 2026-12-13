import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";

const workflowSteps = [
  ["01", "Capture", "Start with the client's original request."],
  ["02", "Clarify", "Resolve open questions by impact."],
  ["03", "Review", "Trace requirements back to evidence."],
  ["04", "Build", "Share a brief everyone can trust."],
];

function LandingPage({ onGetStarted, theme }) {
  return (
    <div className="app-root br-public-root" data-theme={theme}>
      <header className="br-public-header">
        <a aria-label="BriefReady home" className="br-public-brand" href="/">
          <span className="br-public-brand-mark">
            <Icon name="sparkles" size={18} />
          </span>
          <span>
            <strong>BriefReady</strong>
            <small>Never guess. Clarify before you build.</small>
          </span>
        </a>
        <Button onClick={onGetStarted} variant="ghost">
          Sign in
        </Button>
      </header>

      <main className="br-public-main">
        <section aria-labelledby="public-hero-title" className="br-public-hero">
          <p className="br-eyebrow">FROM CLIENT IDEA TO CLEAR SCOPE</p>
          <h1 id="public-hero-title">
            Turn unclear ideas into build-ready requirements.
          </h1>
          <p className="br-public-description">
            BriefReady turns client conversations into traceable requirements,
            focused clarifications, and a review-ready project brief while
            keeping assumptions visible along the way.
          </p>
          <div className="br-public-actions">
            <Button className="br-primary-button" onClick={onGetStarted}>
              Get started
              <Icon name="arrowRight" size={16} />
            </Button>
            <a
              className="button button-secondary button-medium"
              href="#how-it-works"
            >
              Explore How It Works
            </a>
          </div>
          <p className="br-public-note">
            Your project workspace is available after you sign in.
          </p>
        </section>

        <section
          aria-labelledby="how-it-works-title"
          className="br-public-process"
          id="how-it-works"
        >
          <div className="br-public-process-heading">
            <p className="br-eyebrow">A CLEAR PATH FOR EVERY PROJECT</p>
            <h2 id="how-it-works-title">From first ask to shared understanding.</h2>
          </div>
          <ol className="br-public-workflow">
            {workflowSteps.map(([number, title, description]) => (
              <li key={number}>
                <span aria-hidden="true">{number}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="br-public-footer">
        Evidence stays connected. Decisions stay visible. Your team moves forward
        with confidence.
      </footer>
    </div>
  );
}

export default LandingPage;
