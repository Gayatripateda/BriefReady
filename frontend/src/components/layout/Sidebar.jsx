import { Icon } from "../ui/Icon.jsx";
import { Button } from "../ui/Button.jsx";

const navigationGroups = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "home", label: "Overview", icon: "grid" },
      { id: "analysis", label: "Analyze request", icon: "sparkles" },
    ],
  },
  {
    id: "project",
    label: "Project",
    items: [
      { id: "questions", label: "Clarifications", icon: "help" },
      { id: "brief", label: "Project brief", icon: "fileText" },
      { id: "review", label: "Human review", icon: "check" },
      { id: "confirmed", label: "Confirmed brief", icon: "check" },
    ],
  },
  {
    id: "library",
    label: "Library",
    items: [{ id: "saved", label: "Saved briefs", icon: "fileText" }],
  },
];

function Sidebar({
  accountEmail,
  activeView,
  isExampleProject,
  isCollapsed,
  isInert,
  navigationRef,
  onClose,
  onNavigate,
  projectName,
}) {
  const displayProjectName = isExampleProject
    ? "Example project"
    : projectName.trim() || "Untitled project";
  const projectInitial = displayProjectName.charAt(0).toUpperCase();
  const accountLabel = accountEmail || "Local workspace";
  const accountInitial = accountEmail?.charAt(0).toUpperCase() || "L";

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
        aria-current={activeView === "home" ? "page" : undefined}
        aria-label="BriefReady home"
        className="br-brand"
        href="#analysis"
        onClick={(event) => {
          event.preventDefault();
          onNavigate("home");
        }}
      >
        <span aria-hidden="true" className="br-brand-mark">
          <Icon name="sparkles" size={18} />
        </span>
        <span className="br-brand-copy">
          <strong>BriefReady</strong>
          <span>Obsidian Intelligence</span>
        </span>
      </a>

      <div className="br-project-context">
        <span className="br-project-avatar">{projectInitial}</span>
        <span className="br-project-copy">
          <strong>{displayProjectName}</strong>
          <span>
            {isExampleProject ? "Demo content · not saved" : "Current project"}
          </span>
        </span>
      </div>

      <nav
        aria-label="Main menu"
        className="br-sidebar-navigation"
        ref={navigationRef}
      >
        {navigationGroups.map((group) => (
          <div className="br-nav-group" key={group.id}>
            <p className="br-sidebar-label">{group.label}</p>
            {group.items.map((item) => (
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
          </div>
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
        <div
          aria-label="Profile"
          className="br-sidebar-profile"
          role="group"
          title={accountLabel}
        >
          <span aria-hidden="true" className="br-profile-avatar">
            {accountInitial}
          </span>
          <span className="br-profile-copy">
            <strong>{accountLabel}</strong>
            <span>{accountEmail ? "Account projects" : "Saved on this device"}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
