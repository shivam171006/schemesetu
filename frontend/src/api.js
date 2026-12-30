const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const TOKEN_KEY = "schemesetu_token";

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function authHeaders(extra = {}) {
  const token = getAuthToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

async function parseJsonOrThrow(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Server error: ${response.status}`);
  }
  return data;
}

export async function registerUser({ name, email, password }) {
  const response = await fetch(`${API_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return parseJsonOrThrow(response);
}

export async function loginUser({ email, password }) {
  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonOrThrow(response);
}

export async function getMe() {
  const response = await fetch(`${API_URL}/me`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(response);
}

export async function saveMyProfile(profile) {
  const response = await fetch(`${API_URL}/me/profile`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(profile),
  });
  return parseJsonOrThrow(response);
}

export async function deleteMyAccount() {
  const response = await fetch(`${API_URL}/me`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseJsonOrThrow(response);
}

export async function checkEligibility(profile) {
  const response = await fetch(`${API_URL}/check-eligibility`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(profile),
  });
  return parseJsonOrThrow(response);
}

export async function extractProfileFromText(text) {
  const response = await fetch(`${API_URL}/profile/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return parseJsonOrThrow(response);
}

export async function checkScam(text) {
  const response = await fetch(`${API_URL}/check-scam`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return parseJsonOrThrow(response);
}

export async function getSchemes() {
  const response = await fetch(`${API_URL}/schemes`);
  return parseJsonOrThrow(response);
}

export async function getScheme(id) {
  const response = await fetch(`${API_URL}/schemes/${encodeURIComponent(id)}`);
  return parseJsonOrThrow(response);
}

export async function getAdminStats() {
  const response = await fetch(`${API_URL}/admin/stats`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(response);
}

export async function createAdminScheme(scheme) {
  const response = await fetch(`${API_URL}/admin/schemes`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(scheme),
  });
  return parseJsonOrThrow(response);
}

export async function updateAdminScheme(id, scheme) {
  const response = await fetch(`${API_URL}/admin/schemes/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(scheme),
  });
  return parseJsonOrThrow(response);
}

export async function deleteAdminScheme(id) {
  const response = await fetch(`${API_URL}/admin/schemes/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return parseJsonOrThrow(response);
}

export async function getChatStatus() {
  const response = await fetch(`${API_URL}/chat/status`);
  return parseJsonOrThrow(response);
}

export async function getChatHistory() {
  const response = await fetch(`${API_URL}/chat/history`, {
    headers: authHeaders(),
  });
  return parseJsonOrThrow(response);
}

export async function sendChatMessage({ message, lang, profile, history }) {
  const response = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      message,
      lang,
      profile: profile || null,
      history: history || [],
    }),
  });
  return parseJsonOrThrow(response);
}

export async function submitFeedback({ scheme_id, rating, comment }) {
  const response = await fetch(`${API_URL}/feedback`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      scheme_id: scheme_id || null,
      rating,
      comment: comment || "",
    }),
  });
  return parseJsonOrThrow(response);
}

export async function getFeedback(schemeId) {
  const query = schemeId ? `?scheme_id=${encodeURIComponent(schemeId)}` : "";
  const response = await fetch(`${API_URL}/feedback${query}`);
  return parseJsonOrThrow(response);
}
