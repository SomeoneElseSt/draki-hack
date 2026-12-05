// All runtime settings, read once from the environment.

/**
 * Only TrustedRouter models tagged E2EE are allowed (Stiven's rule): there is no fallback to a
 * non-E2EE model. `trustedrouter/e2e` is TrustedRouter's E2EE route; `whisper-large-v3-turbo` is
 * tagged E2EE + ZDR in GET https://api.trustedrouter.com/v1/models. Override only with another
 * E2EE-tagged id.
 */
export const E2EE_CHAT_MODEL = process.env.CHAT_MODEL || "trustedrouter/e2e";
export const E2EE_TRANSCRIBE_MODEL = process.env.TRANSCRIBE_MODEL || "openai/whisper-large-v3-turbo";

export const TRUSTED_ROUTER_BASE_URL = process.env.TRUSTED_ROUTER_BASE_URL || "https://api.trustedrouter.com/v1";
export const TRUSTED_ROUTER_API_KEY = process.env.TRUSTED_ROUTER_API_KEY || "";

export const PORT = Number(process.env.PORT || 8787);
export const HOST = process.env.HOST || "0.0.0.0";
export const DB_PATH = process.env.DB_PATH || "./data/heally.db";
/** When set, every route except GET /health requires `Authorization: Bearer <API_TOKEN>`. */
export const API_TOKEN = process.env.API_TOKEN || "";

/** context.dev web search. Without a key, keyless search is used (titles and snippets only, rate limited). */
export const CONTEXT_DEV_API_KEY = process.env.CONTEXT_DEV_API_KEY || "";
/** Set to 1 to ask context.dev for zero data retention (needs an organization with ZDR access). */
export const CONTEXT_DEV_ZDR = process.env.CONTEXT_DEV_ZDR === "1";
/** If > 0, re-run enrichment on this interval (minutes) when symptoms changed since the last run. */
export const ENRICH_INTERVAL_MINUTES = Number(process.env.ENRICH_INTERVAL_MINUTES || 0);

/** TrustedRouter's limit for transcription uploads. */
export const MAX_AUDIO_BYTES = 7 * 1024 * 1024;

/** Largest doctor-visit recording POST /visits accepts: 16 kHz mono 16-bit WAV, about 78 minutes. */
export const MAX_VISIT_BYTES = 150 * 1024 * 1024;
/** Each visit chunk is this long: 180 s * 32 KB/s = 5.76 MB, safely under MAX_AUDIO_BYTES. */
export const VISIT_CHUNK_SECONDS = 180;
/** Transcription requests in flight at once for one visit. */
export const VISIT_TRANSCRIBE_CONCURRENCY = 2;
/** Transcript characters per speaker-labelling request (about 20 minutes of speech). */
export const VISIT_DIARIZE_WINDOW_CHARS = 16_000;

/**
 * Max characters of symptom history sent with a chat request (roughly 4 chars per token).
 * `trustedrouter/e2e` advertises a 1M-token context, but the pool has smaller models too, so the
 * history is trimmed newest-first beyond this. 1M chars is about 250k tokens.
 */
export const CHAT_HISTORY_MAX_CHARS = Number(process.env.CHAT_HISTORY_MAX_CHARS || 1_000_000);
