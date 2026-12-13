import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/Button.jsx";
import { Icon } from "../ui/Icon.jsx";

const viewTitles = {
  home: "Overview",
  analysis: "Analyze request",
  brief: "Project brief",
  questions: "Clarifications",
  review: "Human review",
  confirmed: "Confirmed brief",
  saved: "Saved briefs",
};

function Topbar({
  accountEmail,
  activeView,
  isCompactNav,
  isDrawerOpen,
  isSidebarCollapsed,
  onOpenAccount,
  onToggleSidebar,
  onToggleTheme,
  sidebarToggleRef,
  theme,
}) {
  const [openPanel, setOpenPanel] = useState({ id: "", view: activeView });
  const controlsRef = useRef(null);
  const pageTitle = viewTitles[activeView] ?? viewTitles.home;
  const visiblePanel = openPanel.view === activeView ? openPanel.id : "";
  const accountLabel = accountEmail || "Local workspace";
  const accountInitial = accountEmail?.charAt(0).toUpperCase() || "L";

  useEffect(() => {
    if (!visiblePanel) {
      return undefined;
    }

    function handlePointerDown(event) {
      if (!controlsRef.current?.contains(event.target)) {
        setOpenPanel({ id: "", view: activeView });
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpenPanel({ id: "", view: activeView });
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeView, visiblePanel]);

  function togglePanel(panel) {
    setOpenPanel((currentPanel) =>
      currentPanel.id === panel && currentPanel.view === activeView
        ? { id: "", view: activeView }
        : { id: panel, view: activeView },
    );
  }

  return (
    <header className="br-topbar">
      <div className="br-topbar-leading">
        <Button
          aria-controls="briefready-sidebar"
          aria-expanded={
            isCompactNav ? isDrawerOpen : !isSidebarCollapsed
          }
          aria-label={
            isCompactNav
              ? isDrawerOpen
                ? "Close navigation menu"
                : "Open navigation menu"
              : isSidebarCollapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
          }
          className="br-sidebar-toggle"
          onClick={onToggleSidebar}
          ref={sidebarToggleRef}
          size="icon"
          variant="ghost"
        >
          <Icon name="menu" size={19} />
        </Button>
        <div className="br-topbar-heading">
          <nav aria-label="Breadcrumb" className="br-breadcrumbs">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <strong>{pageTitle}</strong>
          </nav>
          <h1 className="br-topbar-title">{pageTitle}</h1>
        </div>
      </div>

      <div className="br-topbar-actions">
        <span className="br-preview-status">
          <span aria-hidden="true" />
          {accountEmail ? "Account synced" : "Local workspace"}
        </span>
        <Button
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          onClick={onToggleTheme}
          size="icon"
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          variant="ghost"
          className="br-theme-toggle"
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
        </Button>
        <div className="br-topbar-controls" ref={controlsRef}>
          <div className="br-topbar-control">
            <Button
              aria-controls="br-notifications-panel"
              aria-expanded={visiblePanel === "notifications"}
              aria-haspopup="dialog"
              aria-label="Notifications"
              className="br-notification-trigger"
              onClick={() => togglePanel("notifications")}
              size="icon"
              variant="ghost"
            >
              <Icon name="bell" size={18} />
            </Button>
            {visiblePanel === "notifications" && (
              <div
                aria-label="Notifications"
                className="br-topbar-popover br-notifications-popover"
                id="br-notifications-panel"
                role="dialog"
              >
                <strong>Notifications</strong>
                <p>You're all caught up.</p>
                <span>Workspace updates will appear here.</span>
              </div>
            )}
          </div>
          <div className="br-topbar-control">
            <Button
              aria-controls="br-profile-panel"
              aria-expanded={visiblePanel === "profile"}
              aria-haspopup="dialog"
              aria-label="Open profile menu"
              className="br-profile-trigger"
              onClick={() => togglePanel("profile")}
              variant="secondary"
            >
              <span aria-hidden="true" className="br-user-avatar">
                {accountInitial}
              </span>
              <span className="br-profile-trigger-name">{accountLabel}</span>
              <Icon name="chevronDown" size={15} />
            </Button>
            {visiblePanel === "profile" && (
              <div
                aria-label="Profile"
                className="br-topbar-popover br-profile-popover"
                id="br-profile-panel"
                role="dialog"
              >
                <strong>{accountLabel}</strong>
                <span>{accountEmail ? "Account projects" : "Saved on this device"}</span>
                <p>
                  {accountEmail
                    ? "Account projects are stored on the BriefReady server."
                    : "Sign in to sync projects across devices."}
                </p>
                <Button
                  onClick={() => {
                    setOpenPanel({ id: "", view: activeView });
                    onOpenAccount();
                  }}
                  variant="secondary"
                >
                  {accountEmail ? "Manage account" : "Account / Sign in"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Topbar;
