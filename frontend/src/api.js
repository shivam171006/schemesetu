const API_URL = import.meta.env.VITE_API_URL || "/api";

export async function checkEligibility(profile) {
  const response = await fetch(`${API_URL}/check-eligibility`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
  return response.json();
}

export async function getScheme(id) {
  const response = await fetch(`${API_URL}/schemes/${encodeURIComponent(id)}`);

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
  return response.json();
}

export async function getChatStatus() {
  const response = await fetch(`${API_URL}/chat/status`);
  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
  return response.json();
}

export async function sendChatMessage({ message, lang, profile, history }) {
  const response = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      lang,
      profile: profile || null,
      history: history || [],
    }),
  });

  if (!response.ok) {
    throw new Error(`Server error: ${response.status}`);
  }
  return response.json();
}