function createItemId(prefix, index, text) {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  return `${prefix}-${index + 1}-${slug || "item"}`;
}

export function mapAnalysisToWorkspace(analysis, workspace) {
  const brief = analysis.project_brief;
  const previousDeliverables = workspace.analysis
    ? workspace.deliverables
    : [];
  const previousQuestions = workspace.analysis ? workspace.questions : [];

  const deliverables = analysis.deliverables.map((text, index) => {
    const previous = previousDeliverables.find((item) => item.text === text);
    return {
      id: previous?.id || createItemId("deliverable", index, text),
      text,
      checked: previous?.checked || false,
    };
  });

  const questions = analysis.clarification_questions.map((item, index) => {
    const previous = previousQuestions.find(
      (question) =>
        question.question === item.question && question.context === item.reason,
    );
    return {
      id: previous?.id || createItemId("question", index, item.question),
      question: item.question,
      context: item.reason,
      answer: previous?.answer || "",
      priority: null,
      resolved: previous?.resolved || false,
    };
  });

  return {
    ...workspace,
    analysis,
    reviewStatus: "draft",
    reviewChecklist: {
      requirements: false,
      brief: false,
      deliverables: false,
      questions: false,
    },
    confirmedAt: null,
    brief: {
      projectName: brief.project_name || "",
      client: brief.client_name || "",
      objective: brief.objective || "",
      audience: brief.target_audience || "",
      scope: brief.scope.join("\n"),
      experience: brief.experience || "",
      timeline: brief.timeline || "",
      openItems: brief.open_items.join("\n"),
    },
    deliverables,
    questions,
  };
}
