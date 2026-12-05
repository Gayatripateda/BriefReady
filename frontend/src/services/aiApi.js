const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const briefTextFields = [
  "project_name",
  "client_name",
  "objective",
  "target_audience",
  "experience",
  "timeline",
];

function isAnalysisText(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 500
  );
}

function isTextList(value, maxLength) {
  return (
    Array.isArray(value) &&
    value.length <= maxLength &&
    value.every(isAnalysisText)
  );
}

export function isAnalysisResponse(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const brief = value.project_brief;
  return (
    isTextList(value.stated, 30) &&
    isTextList(value.unclear, 30) &&
    isTextList(value.to_be_confirmed, 30) &&
    isTextList(value.deliverables, 30) &&
    Array.isArray(value.clarification_questions) &&
    value.clarification_questions.length <= 20 &&
    value.clarification_questions.every(
      (item) =>
        item &&
        typeof item === "object" &&
        isAnalysisText(item.question) &&
        isAnalysisText(item.reason),
    ) &&
    brief &&
    typeof brief === "object" &&
    !Array.isArray(brief) &&
    briefTextFields.every(
      (field) => brief[field] === null || isAnalysisText(brief[field]),
    ) &&
    isTextList(brief.scope, 20) &&
    isTextList(brief.open_items, 20)
  );
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The backend returned an invalid response.", {
        cause: error,
      });
    }
    throw error;
  }
}

export async function sendPrompt(prompt) {
  const response = await fetch(`${API_BASE_URL}/api/ai/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });

  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(data.detail || "The AI request failed.");
  }
  if (typeof data.reply !== "string") {
    throw new Error("The backend response did not contain a reply.");
  }

  return data.reply;
}

export async function analyzeProjectRequest(requestText) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ request_text: requestText }),
    });
  } catch (error) {
    throw new Error(
      "Could not reach the BriefReady API. Check that the backend is running and VITE_API_BASE_URL is correct.",
      { cause: error },
    );
  }

  const data = await readJsonResponse(response);
  if (!response.ok) {
    const message =
      typeof data?.detail === "string"
        ? data.detail
        : "The analysis request was rejected by the backend.";
    throw new Error(message);
  }
  if (!isAnalysisResponse(data)) {
    throw new Error("The backend returned an invalid analysis response.");
  }

  return data;
}
