function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isClarificationAnswer(value) {
  return (
    isRecord(value) &&
    typeof value.question === "string" &&
    typeof value.context === "string" &&
    typeof value.answer === "string" &&
    Boolean(value.answer.trim())
  );
}

export function normalizeClarificationAnswers(answers, questions = []) {
  const normalized = new Map();
  const candidates = [
    ...(Array.isArray(answers) ? answers : []),
    ...(Array.isArray(questions)
      ? questions.map((question) => ({
          question: question?.question,
          context: question?.context,
          answer: question?.answer,
          evidence: question?.evidence,
        }))
      : []),
  ];

  for (const candidate of candidates) {
    if (!isClarificationAnswer(candidate)) {
      continue;
    }

    const key = JSON.stringify([candidate.question, candidate.context]);
    const normalizedAnswer = {
      question: candidate.question,
      context: candidate.context,
      answer: candidate.answer,
    };
    if (Array.isArray(candidate.evidence) && candidate.evidence.length > 0) {
      normalizedAnswer.evidence = candidate.evidence.filter(
        (link) =>
          isRecord(link) &&
          typeof link.phrase === "string" &&
          link.phrase.trim(),
      );
    }
    normalized.set(key, normalizedAnswer);
  }

  return [...normalized.values()];
}
