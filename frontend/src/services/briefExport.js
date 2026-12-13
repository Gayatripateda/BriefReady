function listLines(value) {
  return value
    ? value
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => `- ${item}`)
        .join("\n")
    : "- Not specified";
}

export function formatProjectBrief({ title, brief, deliverables, reviewStatus }) {
  return [
    `# ${title || brief.projectName || "Project brief"}`,
    "",
    `Status: ${reviewStatus === "confirmed" ? "Confirmed" : "Draft"}`,
    "",
    "## Client",
    brief.client || "Not specified",
    "",
    "## Objective",
    brief.objective || "Not specified",
    "",
    "## Target audience",
    brief.audience || "Not specified",
    "",
    "## Scope",
    listLines(brief.scope),
    "",
    "## Experience and design",
    brief.experience || "Not specified",
    "",
    "## Timeline",
    brief.timeline || "Not specified",
    "",
    "## Open decisions",
    listLines(brief.openItems),
    "",
    "## Deliverables",
    deliverables.length
      ? deliverables
          .map((item) => `- [${item.checked ? "x" : " "}] ${item.text}`)
          .join("\n")
      : "- None",
    "",
  ].join("\n");
}

export function downloadProjectBrief(project) {
  const markdown = formatProjectBrief({
    title: project.title,
    brief: project.workspace?.brief || project.brief,
    deliverables: project.workspace?.deliverables || project.deliverables || [],
    reviewStatus:
      project.workspace?.reviewStatus || project.reviewStatus || "draft",
  });
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeName = (project.title || "project-brief")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  link.href = url;
  link.download = `${safeName || "project-brief"}.md`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
