import {
  clientIp,
  consumeRateLimit,
  contentLength,
  envValue,
  errorResponse,
  isSameOrigin,
  jsonResponse,
  methodNotAllowed,
} from './http';
import { groqFetch } from './groq';

export const MAX_AUDIO_BYTES = 1_572_864; // 1.5 MiB
const MAX_MULTIPART_BYTES = MAX_AUDIO_BYTES + 64 * 1024;
const TRANSCRIBE_RATE_LIMIT = { limit: 6, windowMs: 60_000 } as const;

export const STT_PROMPT =
  'বাংলা স্বাস্থ্য-লক্ষণ: জ্বর, বমি, পাতলা পায়খানা, মাথাব্যথা, চোখ ব্যথা, গায়ে ব্যথা, র‍্যাশ, পানিশূন্যতা, প্রস্রাব কম, দুর্বল, ঘা, চুলকানি, পুঁজ, ফোলা।';

export const MIME_EXTENSIONS: Readonly<Record<string, string>> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'mp4',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function retryAfter(response: Response): HeadersInit | undefined {
  const value = response.headers.get('retry-after');
  return value ? { 'Retry-After': value } : undefined;
}

export async function handleTranscribe(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!isSameOrigin(request)) {
    return errorResponse(403, 'forbidden_origin', 'Cross-origin request rejected.');
  }

  const declaredLength = contentLength(request);
  if (declaredLength !== null && declaredLength > MAX_MULTIPART_BYTES) {
    return errorResponse(413, 'too_large', 'Audio upload is too large.');
  }

  const decision = consumeRateLimit(
    `transcribe:${clientIp(request)}`,
    TRANSCRIBE_RATE_LIMIT,
  );
  if (!decision.allowed) {
    return errorResponse(429, 'rate_limited', 'Too many transcription requests.', {
      'Retry-After': String(decision.retryAfterSec),
    });
  }

  const apiKey = envValue('GROQ_API_KEY');
  if (!apiKey) {
    return errorResponse(503, 'not_configured', 'Voice transcription is not configured.');
  }

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return errorResponse(400, 'invalid_input', 'Expected multipart/form-data.');
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse(400, 'invalid_input', 'Could not read the audio upload.');
  }

  const file = form.get('audio');
  if (!file || typeof file === 'string') {
    return errorResponse(400, 'invalid_input', 'Missing audio file.');
  }
  if (file.size === 0) {
    return errorResponse(400, 'invalid_input', 'The audio file is empty.');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return errorResponse(413, 'too_large', 'Audio upload is too large.');
  }

  const mime = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
  const extension = MIME_EXTENSIONS[mime];
  if (!extension) {
    return errorResponse(400, 'invalid_input', 'Unsupported audio type.');
  }

  const model = envValue('GROQ_STT_MODEL') ?? 'whisper-large-v3';
  const groqForm = new FormData();
  groqForm.append('file', file, `audio.${extension}`);
  groqForm.append('model', model);
  groqForm.append('language', 'bn');
  groqForm.append('temperature', '0');
  groqForm.append('prompt', STT_PROMPT);

  let upstream: Response;
  try {
    upstream = await groqFetch('/audio/transcriptions', {
      method: 'POST',
      body: groqForm,
    }, apiKey);
  } catch {
    return errorResponse(502, 'upstream_error', 'Transcription service unavailable.');
  }

  if (upstream.status === 429) {
    return errorResponse(
      429,
      'rate_limited',
      'Transcription service is rate limited.',
      retryAfter(upstream),
    );
  }
  if (!upstream.ok) {
    return errorResponse(502, 'upstream_error', 'Transcription service failed.');
  }

  const payload: unknown = await upstream.json().catch(() => null);
  if (!isRecord(payload) || typeof payload.text !== 'string') {
    return errorResponse(502, 'upstream_error', 'Transcription response was invalid.');
  }

  const text = payload.text.trim();
  if (!text) {
    return errorResponse(502, 'upstream_error', 'No speech was recognized.');
  }

  return jsonResponse({ text });
}
