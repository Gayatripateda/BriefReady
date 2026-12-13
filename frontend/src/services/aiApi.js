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

function isEvidence(value) {
  return (
    isAnalysisText(value?.phrase) &&
    (value.start === null ||
      value.start === undefined ||
      (Number.isInteger(value.start) && value.start >= 0)) &&
    (value.end === null ||
      value.end === undefined ||
      (Number.isInteger(value.end) &&
        value.end >= (value.start ?? 0)))
  );
}

function isExtractedRequirement(value) {
  return (
    value &&
    typeof value === "object" &&
    (value.id === null ||
      value.id === undefined ||
      typeof value.id === "string") &&
    isAnalysisText(value.text) &&
    ["stated", "unclear", "to_be_confirmed"].includes(value.kind) &&
    Array.isArray(value.evidence) &&
    value.evidence.length <= 10 &&
    value.evidence.every(isEvidence)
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
        isAnalysisText(item.reason) &&
        (item.id === undefined || typeof item.id === "string") &&
        (item.priority === undefined ||
          ["High", "Medium", "Low"].includes(item.priority)) &&
        (item.priority_explanation === undefined ||
          isAnalysisText(item.priority_explanation)) &&
        (item.impact_areas === undefined ||
          (Array.isArray(item.impact_areas) &&
            item.impact_areas.every((area) =>
              ["scope", "cost", "timeline", "implementation"].includes(area),
            ))) &&
        (item.depends_on === undefined ||
          (Array.isArray(item.depends_on) &&
            item.depends_on.every((id) => typeof id === "string"))) &&
        (item.evidence === undefined ||
          (Array.isArray(item.evidence) &&
            item.evidence.length <= 10 &&
            item.evidence.every(isEvidence))),
    ) &&
    (value.extracted_requirements === undefined ||
      (Array.isArray(value.extracted_requirements) &&
        value.extracted_requirements.length <= 30 &&
        value.extracted_requirements.every(isExtractedRequirement))) &&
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

export function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configuredUrl) {
    let apiUrl;
    try {
      apiUrl = new URL(configuredUrl);
    } catch {
      throw new Error(
        "VITE_API_BASE_URL must be an absolute backend origin, such as https://briefready-api.example.com.",
      );
    }

    const isLoopbackHost = ["localhost", "127.0.0.1", "[::1]"].includes(
      apiUrl.hostname,
    );
    if (
      !["http:", "https:"].includes(apiUrl.protocol) ||
      apiUrl.username ||
      apiUrl.password ||
      apiUrl.pathname !== "/" ||
      apiUrl.search ||
      apiUrl.hash
    ) {
      throw new Error(
        "VITE_API_BASE_URL must be an origin without credentials, paths, queries, or fragments.",
      );
    }

    if (
      import.meta.env.PROD &&
      apiUrl.protocol !== "https:" &&
      !isLoopbackHost
    ) {
      throw new Error(
        "Production VITE_API_BASE_URL must use HTTPS. HTTP is allowed only for a local loopback API.",
      );
    }

    return apiUrl.origin;
  }

  if (import.meta.env.DEV) {
    return "http://127.0.0.1:8000";
  }

  throw new Error(
    "BriefReady API is not configured. Set VITE_API_BASE_URL to the backend URL and rebuild the frontend.",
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
  const response = await fetch(`${getApiBaseUrl()}/api/ai/chat`, {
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

export async function analyzeProjectRequest(
  requestText,
  clarificationContext = "",
) {
  const apiBaseUrl = getApiBaseUrl();
  const requestBody = { request_text: requestText };
  if (clarificationContext) {
    requestBody.clarification_context = clarificationContext;
  }

  let response;
  try {
    response = await fetch(`${apiBaseUrl}/api/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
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
