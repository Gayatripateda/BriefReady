import { Button } from "../ui/Button.jsx";
import { Icon } from "../ui/Icon.jsx";

const viewTitles = {
  analysis: "Analyze request",
  brief: "Project brief",
  questions: "Clarification questions",
};

function Topbar({
  activeView,
  isCompactNav,
  isDrawerOpen,
  isSidebarCollapsed,
  onToggleSidebar,
  onToggleTheme,
  sidebarToggleRef,
  theme,
}) {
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
        <div className="br-breadcrumbs">
          <span>Workspace</span>
          <span aria-hidden="true">/</span>
          <strong>{viewTitles[activeView]}</strong>
        </div>
      </div>

      <div className="br-topbar-actions">
        <span className="br-preview-status">
          <span aria-hidden="true" />
          Local preview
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
        <span className="br-user-avatar" aria-label="Gayatri Pateda">
          GP
        </span>
      </div>
    </header>
  );
}

export default Topbar;
