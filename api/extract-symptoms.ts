import { handleExtract } from '../server/extract';

// Gemini then Groq needs more than Edge's 25 s first-byte window.
export const config = { runtime: 'nodejs', maxDuration: 60 };

export default { fetch: handleExtract };
