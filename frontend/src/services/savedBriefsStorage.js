import { isAnalysisResponse } from "./aiApi.js";
import {
  isClarificationAnswer,
  normalizeClarificationAnswers,
} from "./clarificationAnswers.js";

const STORAGE_KEY = "briefready-saved-briefs-v1";
const STORAGE_VERSION = 1;
const BRIEF_FIELDS = [
  "projectName",
  "client",
  "objective",
  "audience",
  "scope",
  "experience",
  "timeline",
  "openItems",
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isWorkspace(value) {
  return (
    isRecord(value) &&
    typeof value.requestText === "string" &&
    value.requestText.length <= 4000 &&
    isRecord(value.brief) &&
    BRIEF_FIELDS.every((field) => typeof value.brief[field] === "string") &&
    Array.isArray(value.deliverables) &&
    value.deliverables.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.text === "string" &&
        typeof item.checked === "boolean",
    ) &&
    Array.isArray(value.questions) &&
    value.questions.every(
      (question) =>
        isRecord(question) &&
        typeof question.id === "string" &&
        typeof question.question === "string" &&
        typeof question.context === "string" &&
        typeof question.answer === "string" &&
        (question.priority === null ||
          typeof question.priority === "string") &&
        typeof question.resolved === "boolean",
    ) &&
    (value.clarificationAnswers === undefined ||
      (Array.isArray(value.clarificationAnswers) &&
        value.clarificationAnswers.every(isClarificationAnswer))) &&
    (value.analysis === null ||
      value.analysis === undefined ||
      isAnalysisResponse(value.analysis))
  );
}

function normalizeSavedBrief(savedBrief) {
  const savedWorkspace = savedBrief.workspace;
  const checklist = isRecord(savedWorkspace.reviewChecklist)
    ? savedWorkspace.reviewChecklist
    : {};
  return {
    ...savedBrief,
    workspace: {
      ...savedWorkspace,
      clarificationAnswers: normalizeClarificationAnswers(
        savedWorkspace.clarificationAnswers,
        savedWorkspace.questions,
      ),
      analysis: isAnalysisResponse(savedWorkspace.analysis)
        ? savedWorkspace.analysis
        : null,
      savedBriefId:
        typeof savedWorkspace.savedBriefId === "string"
          ? savedWorkspace.savedBriefId
          : savedBrief.id,
      reviewStatus:
        savedWorkspace.reviewStatus === "confirmed" ? "confirmed" : "draft",
      reviewChecklist: Object.fromEntries(
        ["requirements", "brief", "deliverables", "questions"].map((section) => [
          section,
          checklist[section] === true,
        ]),
      ),
      confirmedAt:
        typeof savedWorkspace.confirmedAt === "string"
          ? savedWorkspace.confirmedAt
          : null,
    },
  };
}

function isSavedBrief(value) {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.updatedAt === "string" &&
    isWorkspace(value.workspace)
  );
}

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `saved-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function readSavedBriefs() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    if (
      typeof DOMException !== "undefined" &&
      error instanceof DOMException &&
      ["SecurityError", "QuotaExceededError"].includes(error.name)
    ) {
      return {
        briefs: [],
        error: "Saved briefs are unavailable because browser storage is blocked.",
      };
    }
    throw error;
  }

  if (serialized === null) {
    return { briefs: [], error: "" };
  }

  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    return {
      briefs: [],
      error: "Saved briefs could not be read. Existing browser data was left unchanged.",
    };
  }

  if (
    !isRecord(saved) ||
    saved.version !== STORAGE_VERSION ||
    !Array.isArray(saved.briefs)
  ) {
    return {
      briefs: [],
      error: "Saved briefs data was not recognized. Existing browser data was left unchanged.",
    };
  }

  if (!saved.briefs.every(isSavedBrief)) {
    return {
      briefs: [],
      error: "Some saved brief data is invalid. Existing browser data was left unchanged.",
    };
  }

  return { briefs: saved.briefs.map(normalizeSavedBrief), error: "" };
}

export function saveBriefSnapshot(workspace) {
  if (!isWorkspace(workspace)) {
    throw new Error("The current workspace cannot be saved as a brief.");
  }

  const saved = readSavedBriefs();
  if (saved.error) {
    throw new Error(saved.error);
  }

  const id = workspace.savedBriefId || createId();
  const snapshot = {
    ...workspace,
    clarificationAnswers: normalizeClarificationAnswers(
      workspace.clarificationAnswers,
      workspace.questions,
    ),
    savedBriefId: id,
  };
  const entry = {
    id,
    title: workspace.brief.projectName.trim() || "Untitled brief",
    updatedAt: new Date().toISOString(),
    workspace: snapshot,
  };
  const briefs = [
    entry,
    ...saved.briefs.filter((brief) => brief.id !== id),
  ];

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: STORAGE_VERSION, briefs }),
  );

  return { id, briefs };
}

export function removeSavedBrief(id) {
  const saved = readSavedBriefs();
  if (saved.error) {
    throw new Error(saved.error);
  }
  const briefs = saved.briefs.filter((brief) => brief.id !== id);
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: STORAGE_VERSION, briefs }),
  );
  return briefs;
}

export function markSavedBriefImported(id, projectId) {
  const saved = readSavedBriefs();
  if (saved.error) {
    throw new Error(saved.error);
  }
  const briefExists = saved.briefs.some((brief) => brief.id === id);
  if (!briefExists) {
    throw new Error("The local brief could not be found.");
  }
  const briefs = saved.briefs.map((brief) =>
    brief.id === id ? { ...brief, importedProjectId: projectId } : brief,
  );
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: STORAGE_VERSION, briefs }),
  );
  return briefs;
}
