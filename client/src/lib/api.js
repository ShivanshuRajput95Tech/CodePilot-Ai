const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Small helper for authenticated JSON requests to the backend.
export async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    // Include JSON content type and the Supabase access token on every request.
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) }
  });

  // Text/CSV/Markdown exports are returned as plain text.
  if (options.raw) {
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Request failed.');
    return response.text();
  }

  // Safely parse JSON (some error responses may not include a JSON body).
  const data = await response.json().catch(() => ({}));
  // Convert non-2xx responses into JS errors so callers can show a message.
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
