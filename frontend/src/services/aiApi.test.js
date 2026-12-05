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
});
