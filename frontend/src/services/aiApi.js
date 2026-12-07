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

function getApiBaseUrl() {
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

export async function analyzeProjectRequest(requestText) {
  const apiBaseUrl = getApiBaseUrl();
  let response;
  try {
    response = await fetch(`${apiBaseUrl}/api/analyze`, {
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
