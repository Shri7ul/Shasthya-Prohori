import { handleVoiceIntake } from '../server/voiceIntake';

// Gemini primary + fallback + Groq can legitimately outlive Edge's 25 s
// first-byte window, so this route runs on the Node.js runtime. The `fetch`
// Web Handler is the Node-runtime entry point (legacy Node handlers use req/res).
export const config = { runtime: 'nodejs', maxDuration: 150 };

export default { fetch: handleVoiceIntake };
