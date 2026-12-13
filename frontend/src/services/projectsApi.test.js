import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createProject,
  createShareLink,
  getSharedBrief,
  loginAccount,
  logoutAccount,
} from "./projectsApi.js";

const fetchMock = vi.fn();

function response(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(data),
  };
}

describe("account and project API client", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("VITE_API_BASE_URL", "http://127.0.0.1:8000");
    vi.stubEnv("DEV", false);
    vi.stubEnv("PROD", true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses a bearer session for project writes", async () => {
    const workspace = { requestText: "Fixture source request." };
    fetchMock.mockResolvedValue(response({ id: "fixture-project" }, 201));

    await expect(
      createProject("fixture-token", workspace),
    ).resolves.toEqual({ id: "fixture-project" });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/api/projects",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer fixture-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ workspace }),
      }),
    );
  });

  it("maps login response and preserves backend authorization errors", async () => {
    fetchMock.mockResolvedValue(
      response({
        access_token: "fixture-token",
        user: { id: "fixture-user", email: "fixture@example.test" },
      }),
    );
    await expect(
      loginAccount("fixture@example.test", "fixture-password"),
    ).resolves.toEqual({
      accessToken: "fixture-token",
      user: { id: "fixture-user", email: "fixture@example.test" },
    });

    fetchMock.mockResolvedValue(
      response({ detail: "Sign in again." }, 401),
    );
    await expect(
      createProject("expired-token", { requestText: "Fixture" }),
    ).rejects.toMatchObject({ message: "Sign in again.", status: 401 });
  });

  it("supports tokenized shared briefs and a no-content logout", async () => {
    fetchMock.mockResolvedValue(response({ title: "Fixture brief" }));
    await expect(getSharedBrief("token/with path")).resolves.toEqual({
      title: "Fixture brief",
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://127.0.0.1:8000/api/shared/token%2Fwith%20path",
    );

    fetchMock.mockResolvedValue(response(null, 204));
    await expect(logoutAccount("fixture-token")).resolves.toBeUndefined();
  });

  it("returns a newly generated share token", async () => {
    fetchMock.mockResolvedValue(response({ share_token: "fixture-share" }));
    await expect(
      createShareLink("fixture-token", "project-1"),
    ).resolves.toEqual({ share_token: "fixture-share" });
  });
});
