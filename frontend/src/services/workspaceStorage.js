import {
  initialBrief,
  initialDeliverables,
  initialQuestions,
  sampleRequest,
} from "../features/analysis/sampleData.js";
import { normalizeClarificationAnswers } from "./clarificationAnswers.js";
import { isAnalysisResponse } from "./aiApi.js";

const STORAGE_KEY = "briefready-workspace-v1";
const STORAGE_VERSION = 1;
const STORAGE_ERROR_NAMES = ["SecurityError", "QuotaExceededError"];

function createDefaultWorkspace() {
  return {
    requestText: sampleRequest,
    brief: { ...initialBrief },
    deliverables: initialDeliverables.map((item) => ({ ...item })),
    questions: initialQuestions.map((question) => ({ ...question })),
    clarificationAnswers: [],
    analysis: null,
    savedBriefId: "",
    reviewStatus: "draft",
    reviewChecklist: {
      requirements: false,
      brief: false,
      deliverables: false,
      questions: false,
    },
    confirmedAt: null,
  };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function storageErrorMessage(error) {
  if (
    typeof DOMException !== "undefined" &&
    error instanceof DOMException &&
    STORAGE_ERROR_NAMES.includes(error.name)
  ) {
    return "Browser storage is unavailable. Changes may not survive a refresh.";
  }

  throw error;
}

function normalizeWorkspace(savedWorkspace) {
  const savedBrief = isRecord(savedWorkspace.brief) ? savedWorkspace.brief : {};
  const savedDeliverables = Array.isArray(savedWorkspace.deliverables)
    ? savedWorkspace.deliverables
    : initialDeliverables;
  const savedQuestions = Array.isArray(savedWorkspace.questions)
    ? savedWorkspace.questions
    : initialQuestions;
  const questions = savedQuestions
    .filter(
      (question) =>
        isRecord(question) &&
        typeof question.id === "string" &&
        typeof question.question === "string" &&
        typeof question.context === "string" &&
        (question.priority === null ||
          typeof question.priority === "string") &&
        typeof question.resolved === "boolean",
    )
    .map((question) => ({
      id: question.id,
      question: question.question,
      context: question.context,
      answer: typeof question.answer === "string" ? question.answer : "",
      priority: question.priority,
      resolved: question.resolved,
      ...(typeof question.priorityExplanation === "string"
        ? { priorityExplanation: question.priorityExplanation }
        : {}),
      ...(Array.isArray(question.impactAreas)
        ? { impactAreas: question.impactAreas }
        : {}),
      ...(Array.isArray(question.dependsOn)
        ? { dependsOn: question.dependsOn }
        : {}),
      ...(question.historyOnly === true ? { historyOnly: true } : {}),
      ...(Array.isArray(question.evidence)
        ? {
            evidence: question.evidence.filter(
              (item) =>
                item &&
                typeof item === "object" &&
                typeof item.phrase === "string",
            ),
          }
        : {}),
    }));

  return {
    requestText:
      typeof savedWorkspace.requestText === "string"
        ? savedWorkspace.requestText.slice(0, 4000)
        : sampleRequest,
    brief: Object.fromEntries(
      Object.keys(initialBrief).map((field) => [
        field,
        typeof savedBrief[field] === "string"
          ? savedBrief[field]
          : initialBrief[field],
      ]),
    ),
    deliverables: savedDeliverables
      .filter(
        (item) =>
          isRecord(item) &&
          typeof item.id === "string" &&
          typeof item.text === "string" &&
          typeof item.checked === "boolean",
      )
      .map((item) => ({
        id: item.id,
        text: item.text,
        checked: item.checked,
      })),
    questions,
    clarificationAnswers: normalizeClarificationAnswers(
      savedWorkspace.clarificationAnswers,
      questions,
    ),
    analysis: isAnalysisResponse(savedWorkspace.analysis)
      ? savedWorkspace.analysis
      : null,
    savedBriefId:
      typeof savedWorkspace.savedBriefId === "string"
        ? savedWorkspace.savedBriefId
        : "",
    reviewStatus:
      savedWorkspace.reviewStatus === "confirmed" ? "confirmed" : "draft",
    reviewChecklist: Object.fromEntries(
      ["requirements", "brief", "deliverables", "questions"].map((section) => [
        section,
        isRecord(savedWorkspace.reviewChecklist) &&
          savedWorkspace.reviewChecklist[section] === true,
      ]),
    ),
    confirmedAt:
      typeof savedWorkspace.confirmedAt === "string"
        ? savedWorkspace.confirmedAt
        : null,
  };
}

export function readWorkspace() {
  let serialized;

  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    return {
      workspace: createDefaultWorkspace(),
      error: storageErrorMessage(error),
      warning: "",
    };
  }

  if (serialized === null) {
    return { workspace: createDefaultWorkspace(), error: "", warning: "" };
  }

  let savedWorkspace;
  try {
    savedWorkspace = JSON.parse(serialized);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }

    return {
      workspace: createDefaultWorkspace(),
      error: "",
      warning: "Saved workspace data could not be read. The sample workspace was restored.",
    };
  }

  if (!isRecord(savedWorkspace) || savedWorkspace.version !== STORAGE_VERSION) {
    return {
      workspace: createDefaultWorkspace(),
      error: "",
      warning: "Saved workspace data was not recognized. The sample workspace was restored.",
    };
  }

  return {
    workspace: normalizeWorkspace(savedWorkspace),
    error: "",
    warning: "",
  };
}

export function saveWorkspace(workspace) {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...workspace, version: STORAGE_VERSION }),
  );
}

export function getWorkspaceStorageError(error) {
  return storageErrorMessage(error);
}
