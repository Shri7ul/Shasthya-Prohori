import { handleVoiceIntake } from '../server/voiceIntake';

// The provider chain is capped at 35 s server-side; 60 s keeps runtime
// overhead and response streaming inside Vercel Hobby's allowed duration.
// The `fetch` Web Handler is the Node-runtime entry point.
export const config = { runtime: 'nodejs', maxDuration: 60 };

export default { fetch: handleVoiceIntake };
