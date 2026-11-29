const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const GROQ_TIMEOUT_MS = 25_000;

export async function groqFetch(
  path: string,
  init: RequestInit,
  apiKey: string,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);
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
