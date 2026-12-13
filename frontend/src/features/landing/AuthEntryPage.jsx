import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import AccountPanel from "../saved-briefs/AccountPanel.jsx";

function AuthEntryPage({
  authBusy,
  authError,
  onAuthenticate,
  onBack,
  onContinueAsGuest,
  theme,
}) {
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
        <Button onClick={onBack} variant="ghost">
          Back to landing
        </Button>
      </header>
      <main className="br-auth-main">
        <div className="br-auth-intro">
          <p className="br-eyebrow">YOUR PROJECTS, READY WHEN YOU ARE</p>
          <h1>Sign in to your workspace.</h1>
          <p>Access saved projects and continue turning ideas into clear briefs.</p>
        </div>
        <AccountPanel
          account={null}
          authBusy={authBusy}
          authError={authError}
          onAuthenticate={onAuthenticate}
        />
        <div className="br-auth-guest">
          <p>Prefer not to create an account?</p>
          <Button onClick={onContinueAsGuest} variant="secondary">
            Continue as guest
          </Button>
          <small>Guest projects stay in this browser and do not sync.</small>
        </div>
      </main>
    </div>
  );
}

export default AuthEntryPage;
