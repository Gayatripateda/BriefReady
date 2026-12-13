const AREA_WEIGHTS = {
  scope: 2,
  cost: 2,
  timeline: 2,
  implementation: 1,
};

function isUnanswered(question) {
  return !question.answer?.trim() && !question.resolved;
}

export function reassessClarificationPriorities(questions) {
  const unansweredIds = new Set(
    questions.filter(isUnanswered).map((question) => question.id),
  );

  return questions.map((question) => {
    if (!isUnanswered(question)) {
      return question;
    }

    if (
      !question.priorityExplanation &&
      !question.impactAreas?.length &&
      !question.dependsOn?.length
    ) {
      return question;
    }

    const impactAreas = Array.isArray(question.impactAreas)
      ? [...new Set(question.impactAreas.filter((area) => AREA_WEIGHTS[area]))]
      : [];
    const unresolvedDependencies = (question.dependsOn || []).filter((id) =>
      unansweredIds.has(id),
    );
    const score =
      impactAreas.reduce((total, area) => total + AREA_WEIGHTS[area], 0) +
      unresolvedDependencies.length * 2;
    const priority = score >= 6 ? "High" : score >= 3 ? "Medium" : "Low";
    const impactText = impactAreas.length
      ? impactAreas.join(", ")
      : "no listed impact areas";
    const dependencyText = unresolvedDependencies.length
      ? ` It depends on ${unresolvedDependencies.length} unanswered decision(s).`
      : "";

    return {
      ...question,
      priority,
      priorityExplanation: `Updated from ${impactText}.${dependencyText}`,
    };
  });
}
