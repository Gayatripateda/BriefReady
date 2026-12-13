function createItemId(prefix, index, text) {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  return `${prefix}-${index + 1}-${slug || "item"}`;
}

function normalizeQuestionText(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function mapAnalysisToWorkspace(analysis, workspace) {
  const brief = analysis.project_brief;
  const previousDeliverables = workspace.analysis
    ? workspace.deliverables
    : [];
  const previousQuestions = workspace.analysis ? workspace.questions : [];
  const previousRequirements = workspace.analysis?.extracted_requirements || [];
  const extractedRequirements = (analysis.extracted_requirements || []).map(
    (requirement) => {
      const previous = previousRequirements.find(
        (item) =>
          item.id === requirement.id ||
          (item.text === requirement.text &&
            item.kind === requirement.kind),
      );
      return {
        ...requirement,
        id: requirement.id || previous?.id,
        evidence:
          requirement.evidence?.length
            ? requirement.evidence
            : previous?.evidence || [],
      };
    },
  );

  const deliverables = analysis.deliverables.map((text, index) => {
    const previous = previousDeliverables.find((item) => item.text === text);
    return {
      id: previous?.id || createItemId("deliverable", index, text),
      text,
      checked: previous?.checked || false,
    };
  });

  const answerHistory = workspace.clarificationAnswers || [];
  const questions = [];
  const seenQuestions = new Set();

  for (const [index, item] of analysis.clarification_questions.entries()) {
    const key = normalizeQuestionText(item.question);
    if (seenQuestions.has(key)) {
      continue;
    }
    seenQuestions.add(key);

    const previous = previousQuestions.find(
      (question) => normalizeQuestionText(question.question) === key,
    );
    const history = answerHistory.find(
      (answer) => normalizeQuestionText(answer.question) === key,
    );
    const answer = previous?.answer || history?.answer || "";
    questions.push({
      id:
        item.id ||
        previous?.id ||
        createItemId("question", index, item.question),
      question: item.question,
      context: item.reason,
      answer,
      priority: item.priority ?? previous?.priority ?? null,
      priorityExplanation:
        item.priority_explanation ||
        previous?.priorityExplanation ||
        "",
      impactAreas:
        item.impact_areas || previous?.impactAreas || [],
      dependsOn: item.depends_on || previous?.dependsOn || [],
      resolved: previous?.resolved || Boolean(answer.trim()),
      historyOnly: false,
      evidence:
        item.evidence?.length
          ? item.evidence
          : previous?.evidence || history?.evidence || [],
    });
  }

  for (const [index, answer] of answerHistory.entries()) {
    const key = normalizeQuestionText(answer.question);
    if (seenQuestions.has(key)) {
      continue;
    }
    seenQuestions.add(key);
    const previous = previousQuestions.find(
      (question) => normalizeQuestionText(question.question) === key,
    );
    questions.push({
      ...previous,
      id: previous?.id || createItemId("question-history", index, answer.question),
      question: answer.question,
      context: answer.context,
      answer: answer.answer,
      priority: previous?.priority || null,
      priorityExplanation: previous?.priorityExplanation || "",
      impactAreas: previous?.impactAreas || [],
      dependsOn: previous?.dependsOn || [],
      resolved: true,
      evidence: previous?.evidence || answer.evidence || [],
      historyOnly: true,
    });
  }

  return {
    ...workspace,
    analysis: {
      ...analysis,
      extracted_requirements: extractedRequirements,
    },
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
