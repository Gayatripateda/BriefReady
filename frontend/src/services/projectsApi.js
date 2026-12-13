import { getApiBaseUrl } from "./aiApi.js";

async function request(path, { token, method = "GET", body } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    throw new Error("Could not reach the BriefReady API.", { cause: error });
  }

  let payload = null;
  if (response.status !== 204) {
    try {
      payload = await response.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error("The backend returned an invalid response.", {
          cause: error,
        });
      }
      throw error;
    }
  }

  if (!response.ok) {
    const error = new Error(
      typeof payload?.detail === "string"
        ? payload.detail
        : "The request was rejected by the backend.",
    );
    error.status = response.status;
    throw error;
  }
  return payload;
}

function authSessionFromResponse(response) {
  return {
    accessToken: response.access_token,
    user: response.user,
  };
}

export async function registerAccount(email, password) {
  const response = await request("/api/auth/register", {
    method: "POST",
    body: { email, password },
  });
  return authSessionFromResponse(response);
}

export async function loginAccount(email, password) {
  const response = await request("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  return authSessionFromResponse(response);
}

export async function getCurrentAccount(token) {
  return request("/api/auth/me", { token });
}

export async function logoutAccount(token) {
  await request("/api/auth/logout", { token, method: "POST" });
}

export async function listProjects(token) {
  return request("/api/projects", { token });
}

export async function createProject(token, workspace) {
  return request("/api/projects", {
    token,
    method: "POST",
    body: { workspace },
  });
}

export async function updateProject(token, id, workspace) {
  return request(`/api/projects/${encodeURIComponent(id)}`, {
    token,
    method: "PUT",
    body: { workspace },
  });
}

export async function deleteProject(token, id) {
  await request(`/api/projects/${encodeURIComponent(id)}`, {
    token,
    method: "DELETE",
  });
}

export async function createShareLink(token, id) {
  return request(`/api/projects/${encodeURIComponent(id)}/share`, {
    token,
    method: "POST",
  });
}

export async function revokeShareLink(token, id) {
  await request(`/api/projects/${encodeURIComponent(id)}/share`, {
    token,
    method: "DELETE",
  });
}

export async function getSharedBrief(shareToken) {
  return request(`/api/shared/${encodeURIComponent(shareToken)}`);
}
