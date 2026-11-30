const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
export const GROQ_TIMEOUT_MS = 12_000;

export async function groqFetch(
  path: string,
  init: RequestInit,
  apiKey: string,
  timeoutMs = GROQ_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${apiKey}`);

  try {
    return await fetch(`${GROQ_BASE_URL}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}
