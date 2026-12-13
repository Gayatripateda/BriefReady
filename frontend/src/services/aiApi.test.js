import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeProjectRequest } from "./aiApi.js";
import { analysisFixture } from "../test/analysisFixture.js";

const fetchMock = vi.fn();

function jsonResponse(data, ok = true) {
  return {
    ok,
    json: vi.fn().mockResolvedValue(data),
  };
}

describe("analyzeProjectRequest", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("posts request_text and returns a valid structured response", async () => {
    fetchMock.mockResolvedValue(jsonResponse(analysisFixture));
    const requestText = "Fixture: create a bookstore website.";

    await expect(analyzeProjectRequest(requestText)).resolves.toEqual(
      analysisFixture,
    );

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/analyze$/);
    expect(options.method).toBe("POST");
    expect(options.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(options.body)).toEqual({ request_text: requestText });
  });

  it("sends clarification context separately from the original request", async () => {
    fetchMock.mockResolvedValue(jsonResponse(analysisFixture));
    const requestText = "Fixture: original client request.";
    const clarificationContext = "Question: launch date?\nClient answer: September.";

    await analyzeProjectRequest(requestText, clarificationContext);

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      request_text: requestText,
      clarification_context: clarificationContext,
    });
  });

  it("surfaces the backend detail for a rejected request", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ detail: "Fixture: Gemini is unavailable." }, false),
    );

    await expect(analyzeProjectRequest("Fixture request")).rejects.toThrow(
      "Fixture: Gemini is unavailable.",
    );
  });

  it("rejects a successful response with an invalid schema", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ...analysisFixture, stated: [""] }),
    );

    await expect(analyzeProjectRequest("Fixture request")).rejects.toThrow(
      "The backend returned an invalid analysis response.",
    );
  });

  it("reports malformed JSON returned by the backend", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new SyntaxError("Invalid JSON")),
    });

    await expect(analyzeProjectRequest("Fixture request")).rejects.toThrow(
      "The backend returned an invalid response.",
    );
  });

  it("reports network failures without returning an analysis", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(analyzeProjectRequest("Fixture request")).rejects.toThrow(
      "Could not reach the BriefReady API.",
    );
  });

  it("reports missing production API configuration without making a request", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    vi.stubEnv("DEV", false);

    await expect(analyzeProjectRequest("Fixture request")).rejects.toThrow(
      "BriefReady API is not configured. Set VITE_API_BASE_URL",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects insecure remote API URLs in production without making a request", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://briefready-api.example.com");
    vi.stubEnv("DEV", false);
    vi.stubEnv("PROD", true);

    await expect(analyzeProjectRequest("Fixture request")).rejects.toThrow(
      "Production VITE_API_BASE_URL must use HTTPS.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows an HTTP loopback API for a local production preview", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://127.0.0.1:8000/");
    vi.stubEnv("DEV", false);
    vi.stubEnv("PROD", true);
    fetchMock.mockResolvedValue(jsonResponse(analysisFixture));

    await expect(analyzeProjectRequest("Fixture request")).resolves.toEqual(
      analysisFixture,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/api/analyze",
      expect.any(Object),
    );
  });
});
