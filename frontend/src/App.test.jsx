import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { analyzeProjectRequest } from "./services/aiApi.js";
import { analysisFixture } from "./test/analysisFixture.js";

vi.mock("./services/aiApi.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    analyzeProjectRequest: vi.fn(),
  };
});

function createDeferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function requestInput() {
  return screen.getByRole("textbox", { name: "Client project request" });
}

function analyzeButton() {
  return within(screen.getByRole("main")).getByRole("button", {
    name: "Analyze request",
  });
}

describe("BriefReady analysis workflow", () => {
  beforeEach(() => {
    window.localStorage.clear();
    analyzeProjectRequest.mockReset();
  });

  it("shows loading, renders mocked analysis sections, brief, and clarification question", async () => {
    const deferred = createDeferred();
    analyzeProjectRequest.mockReturnValue(deferred.promise);

    render(<App />);
    fireEvent.change(requestInput(), {
      target: { value: "  Fixture: create a bookstore website.  " },
    });
    fireEvent.click(analyzeButton());

    expect(await screen.findByText("Analyzing request…")).toBeTruthy();
    expect(analyzeProjectRequest).toHaveBeenCalledWith(
      "Fixture: create a bookstore website.",
    );

    await act(async () => {
      deferred.resolve(analysisFixture);
    });

    expect(await screen.findByText("Analysis complete")).toBeTruthy();
    expect(screen.getByText(analysisFixture.stated[0])).toBeTruthy();
    expect(screen.getByText(analysisFixture.unclear[0])).toBeTruthy();
    expect(screen.getByText(analysisFixture.to_be_confirmed[0])).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Project brief" }));
    expect(screen.getByLabelText("Project name").value).toBe(
      analysisFixture.project_brief.project_name,
    );
    expect(
      within(screen.getByRole("list")).getByText(
        analysisFixture.deliverables[0],
      ),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Questions" }));
    expect(
      screen.getByText(
        analysisFixture.clarification_questions[0].question,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(analysisFixture.clarification_questions[0].reason),
    ).toBeTruthy();
  });

  it("shows an API error without displaying analysis results", async () => {
    analyzeProjectRequest.mockRejectedValue(
      new Error("Fixture: backend unavailable."),
    );

    render(<App />);
    fireEvent.change(requestInput(), {
      target: { value: "Fixture: request with a backend error." },
    });
    fireEvent.click(analyzeButton());

    const error = await screen.findByRole("alert");
    expect(error.textContent).toContain("Analysis could not be completed");
    expect(error.textContent).toContain("Fixture: backend unavailable.");
    expect(screen.queryByText("Analysis complete")).toBeNull();
    expect(screen.queryByText(analysisFixture.stated[0])).toBeNull();
  });
});
