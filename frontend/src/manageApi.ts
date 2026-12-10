import { API, getToken } from "./api";

export function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const results = (data as { results?: T[] } | null)?.results;
  return results ?? [];
}

export async function errorText(res: Response, fallback: string) {
  const data = await res.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  const [key, value] = Object.entries(data)[0] ?? [];
  const msg = Array.isArray(value) ? String(value[0]) : fallback;
  return key && key !== "non_field_errors" ? `${key}: ${msg}` : msg;
}

// Cover pictures are uploaded as a form, not JSON, so the token is attached here
export function sendForm(
  path: string,
  method: "POST" | "PATCH",
  form: FormData,
) {
  return fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${getToken()}` },
    body: form,
  });
}
