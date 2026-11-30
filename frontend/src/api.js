const API_URL = "http://127.0.0.1:8000";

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