import { describe, expect, it } from "vitest";
import {
  clearAuthSession,
  readAuthSession,
  saveAuthSession,
} from "./authStorage.js";

describe("account session browser storage", () => {
  it("persists and removes a validated session", () => {
    const session = {
      accessToken: "fixture-access-token",
      user: { id: "fixture-user", email: "fixture@example.test" },
    };

    saveAuthSession(session);
    expect(readAuthSession()).toEqual({ session, error: "" });

    clearAuthSession();
    expect(readAuthSession()).toEqual({ session: null, error: "" });
  });

  it("does not accept an invalid stored session", () => {
    window.localStorage.setItem(
      "briefready-account-session-v1",
      JSON.stringify({ accessToken: "fixture-token" }),
    );

    expect(readAuthSession()).toEqual({
      session: null,
      error: "The saved account session is invalid. Sign in again.",
    });
  });
});
