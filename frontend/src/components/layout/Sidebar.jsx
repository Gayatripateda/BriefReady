import { Icon } from "../ui/Icon.jsx";
import { Button } from "../ui/Button.jsx";

const navigationItems = [
  { id: "analysis", label: "Analyze request", icon: "sparkles" },
  { id: "brief", label: "Project brief", icon: "fileText" },
  { id: "questions", label: "Questions", icon: "help" },
];

function Sidebar({
  activeView,
  isCollapsed,
  isInert,
  navigationRef,
  onClose,
  onNavigate,
  projectName,
}) {
  const displayProjectName = projectName.trim() || "Untitled project";
  const projectInitial = displayProjectName.charAt(0).toUpperCase();

  return (
    <aside
      aria-hidden={isInert}
      aria-label="Workspace navigation"
      className="br-sidebar"
      id="briefready-sidebar"
      inert={isInert}
    >
      <Button
        aria-label="Close navigation menu"
        className="br-drawer-close"
        onClick={onClose}
        size="small"
        variant="ghost"
      >
        Close
      </Button>
      <a
        aria-current={activeView === "analysis" ? "page" : undefined}
        aria-label="BriefReady home"
        className="br-brand"
        href="#analysis"
        onClick={(event) => {
          event.preventDefault();
          onNavigate("analysis");
        }}
      >
        <span className="br-brand-mark">
          <Icon name="sparkles" size={19} />
        </span>
        <span className="br-brand-copy">
          <strong>BriefReady</strong>
          <span>Project workspace</span>
        </span>
      </a>

      <div className="br-project-context">
        <span className="br-project-avatar">{projectInitial}</span>
        <span className="br-project-copy">
          <strong>{displayProjectName}</strong>
          <span>Current project</span>
        </span>
      </div>

      <nav
        aria-label="Main menu"
        className="br-sidebar-navigation"
        ref={navigationRef}
      >
        <p className="br-sidebar-label">Workspace</p>
        {navigationItems.map((item) => (
          <button
            aria-label={item.label}
            aria-current={activeView === item.id ? "page" : undefined}
            className={`br-nav-item ${activeView === item.id ? "is-active" : ""}`}
            key={item.id}
            onClick={() => onNavigate(item.id)}
            title={isCollapsed ? item.label : undefined}
            type="button"
          >
            <Icon name={item.icon} size={18} />
            <span className="br-nav-item-label">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="br-sidebar-bottom">
        <div className="br-sidebar-note">
          <span className="br-help-mark">
            <Icon name="activity" size={16} />
          </span>
          <span className="br-help-copy">
            <strong>Clear projects start here</strong>
            <span>Turn ideas into action</span>
          </span>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
