import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";

function AccountPanel({
  account,
  authBusy,
  authError,
  onAuthenticate,
  onLogout,
}) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (account) {
    return (
      <section aria-label="Account" className="br-account-panel">
        <div>
          <p className="br-eyebrow">ACCOUNT PROJECT SYNC</p>
          <h2>{account.email}</h2>
          <p>Saved projects are available wherever you sign in.</p>
          {authError && (
            <p className="br-storage-error" role="alert">
              {authError}
            </p>
          )}
        </div>
        <Button onClick={onLogout} variant="secondary">
          Sign out
        </Button>
      </section>
    );
  }

  return (
    <section aria-label="Account" className="br-account-panel">
      <div>
        <p className="br-eyebrow">ACCOUNT PROJECT SYNC</p>
        <h2>{mode === "register" ? "Create an account" : "Sign in to sync projects"}</h2>
        <p>
          Account projects are stored on the BriefReady server. Drafts saved
          without an account stay in this browser.
        </p>
      </div>
      <form
        className="br-account-form"
        onSubmit={(event) => {
          event.preventDefault();
          onAuthenticate({ email, password, mode });
        }}
      >
        <label className="br-field" htmlFor="account-email">
          <span>Email</span>
          <input
            autoComplete="email"
            id="account-email"
            maxLength={254}
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>
        <label className="br-field" htmlFor="account-password">
          <span>Password</span>
          <input
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            id="account-password"
            maxLength={128}
            minLength={mode === "register" ? 12 : 1}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {mode === "register" && <small>Use at least 12 characters.</small>}
        </label>
        {authError && (
          <p className="br-storage-error" role="alert">
            {authError}
          </p>
        )}
        <div className="br-account-actions">
          <Button className="br-primary-button" disabled={authBusy} type="submit">
            {authBusy
              ? "Please wait..."
              : mode === "register"
                ? "Create account"
                : "Sign in"}
          </Button>
          <Button
            disabled={authBusy}
            onClick={() => {
              setMode((current) =>
                current === "login" ? "register" : "login",
              );
              setPassword("");
            }}
            type="button"
            variant="ghost"
          >
            {mode === "register" ? "I already have an account" : "Create account"}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default AccountPanel;
