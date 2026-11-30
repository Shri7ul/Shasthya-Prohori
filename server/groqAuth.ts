let rejected = false;

/** True after Groq returned 401; the process stops calling Groq until restart. */
export function isGroqAuthRejected(): boolean {
  return rejected;
}

/**
 * One clear warning in development, then suppress every further Groq call.
 * The key itself is never logged.
 */
export function markGroqAuthRejected(): void {
  if (rejected) return;
  rejected = true;
  if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_VOICE === '1') {
    console.warn('[voice-intake] GROQ_API_KEY rejected; skipping Groq for this process.');
  }
}

/** Tests only: let each case start from a clean process-wide auth state. */
export function resetGroqAuthState(): void {
  rejected = false;
}
