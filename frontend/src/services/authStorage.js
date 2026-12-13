const STORAGE_KEY = "briefready-account-session-v1";

function isSession(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof value.accessToken === "string" &&
    value.accessToken.length > 0 &&
    value.user !== null &&
    typeof value.user === "object" &&
    typeof value.user.id === "string" &&
    typeof value.user.email === "string"
  );
}

export function readAuthSession() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    if (isStorageError(error)) {
      return {
        session: null,
        error: "Account sign-in is unavailable because browser storage is blocked.",
      };
    }
    throw error;
  }
  if (serialized === null) {
    return { session: null, error: "" };
  }

  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    return {
      session: null,
      error: "The saved account session could not be read. Sign in again.",
    };
  }

  return isSession(saved)
    ? { session: saved, error: "" }
    : {
        session: null,
        error: "The saved account session is invalid. Sign in again.",
      };
}

export function saveAuthSession(session) {
  if (!isSession(session)) {
    throw new Error("The account session could not be saved.");
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch (error) {
    if (isStorageError(error)) {
      throw new Error("The account session could not be saved in this browser.", {
        cause: error,
      });
    }
    throw error;
  }
}

export function clearAuthSession() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    if (isStorageError(error)) {
      throw new Error("The local account session could not be cleared.", {
        cause: error,
      });
    }
    throw error;
  }
}

function isStorageError(error) {
  return (
    typeof DOMException !== "undefined" &&
    error instanceof DOMException &&
    ["SecurityError", "QuotaExceededError"].includes(error.name)
  );
}
