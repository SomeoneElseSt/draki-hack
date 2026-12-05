// Heally API: one small HTTP service for the app, the in-app voice button and the Watch Shortcut.
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  API_TOKEN,
  CONTEXT_DEV_API_KEY,
  E2EE_CHAT_MODEL,
  E2EE_TRANSCRIBE_MODEL,
  ENRICH_INTERVAL_MINUTES,
  HOST,
  MAX_AUDIO_BYTES,
  PORT,
  TRUSTED_ROUTER_API_KEY,
} from "./config.ts";
import {
  deleteSymptom,
  deleteVisit,
  deleteVitals,
  getSymptom,
  getSymptomEnrichment,
  getVisit,
  latestEnrichment,
  latestVitals,
  listSymptoms,
  listVisits,
  listVitals,
  upsertVitals,
} from "./db.ts";
import { runEnrichment, startEnrichTimer } from "./enrich.ts";
import { logSymptom } from "./symptoms.ts";
import { enrichSymptom } from "./symptomEnrich.ts";
import { runChat } from "./chat.ts";
import { transcribe, TrustedRouterError } from "./trustedrouter.ts";
import { createVisit, declaredSizeTooLarge, readVisitUpload } from "./visits.ts";
import { vitalsBodySchema, vitalsDaysSchema } from "./vitals.ts";

const app = new Hono();

app.use("*", cors());

app.get("/health", (c) =>
  c.json({
    ok: true,
    chatModel: E2EE_CHAT_MODEL,
    transcribeModel: E2EE_TRANSCRIBE_MODEL,
    keyConfigured: Boolean(TRUSTED_ROUTER_API_KEY),
    contextDevKeyConfigured: Boolean(CONTEXT_DEV_API_KEY),
  }),
);

// Shared-secret auth for everything else, on when API_TOKEN is set.
app.use("*", async (c, next) => {
  if (API_TOKEN && c.req.header("Authorization") !== `Bearer ${API_TOKEN}`) {
    return c.json({ error: "unauthorized" }, 401);
  }
  await next();
});

const sourceSchema = z.enum(["app", "voice", "watch", "chat"]);
const severitySchema = z.number().int().min(1).max(10).nullish();

async function parseBody<T extends z.ZodType>(c: { req: { json: () => Promise<unknown> } }, schema: T): Promise<z.infer<T>> {
  const raw = await c.req.json().catch(() => {
    throw new HTTPException(400, { message: "body must be JSON" });
  });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HTTPException(400, { message: z.prettifyError(parsed.error) });
  return parsed.data;
}

// POST /symptoms: log a symptom. Body: { text, source?, severity?, at? }.
app.post("/symptoms", async (c) => {
  const body = await parseBody(
    c,
    z.object({
      text: z.string().trim().min(1).max(4000),
      source: sourceSchema.default("app"),
      severity: severitySchema,
      at: z.iso.datetime({ offset: true }).optional(),
    }),
  );
  return c.json(await logSymptom(body), 201);
});

// GET /symptoms?limit=50: newest first.
app.get("/symptoms", (c) => {
  const limit = Math.min(500, Math.max(1, Number(c.req.query("limit")) || 50));
  return c.json({ symptoms: listSymptoms(limit) });
});

app.get("/symptoms/:id", (c) => {
  const s = getSymptom(c.req.param("id"));
  return s ? c.json(s) : c.json({ error: "not found" }, 404);
});

app.delete("/symptoms/:id", (c) => (deleteSymptom(c.req.param("id")) ? c.body(null, 204) : c.json({ error: "not found" }, 404)));

// POST /symptoms/:id/enrich: community search for one symptom (see symptomEnrich.ts), cached per
// symptom. Body: { timeZone? }. Returns { summary, sources, queries, updatedAt }; takes 10-40 s.
app.post("/symptoms/:id/enrich", async (c) => {
  const symptom = getSymptom(c.req.param("id"));
  if (!symptom) return c.json({ error: "not found" }, 404);
  if (!CONTEXT_DEV_API_KEY) return c.json({ error: "CONTEXT_DEV_API_KEY is not set on the server" }, 503);
  const raw = await c.req.json().catch(() => null);
  const body = z.object({ timeZone: z.string().max(64).optional() }).safeParse(raw ?? {});
  const result = await enrichSymptom(symptom, body.success ? body.data.timeZone : undefined).catch((err: unknown) => err);
  if (result instanceof Error) {
    console.error("symptom enrichment failed:", result.message);
    return c.json({ error: `enrichment failed: ${result.message}` }, 502);
  }
  return c.json(result);
});

// GET /symptoms/:id/enrich: the cached result (404 if it never ran).
app.get("/symptoms/:id/enrich", (c) => {
  const cached = getSymptomEnrichment(c.req.param("id"));
  return cached ? c.json(cached) : c.json({ error: "no enrichment yet" }, 404);
});

// POST /chat. Body: { messages: [{ role: "user"|"assistant", content }], timeZone?: IANA name },
// the conversation so far, ending with the user's new message. The model sees the user's whole
// symptom log and the latest enrichment. Returns { reply, logged }; logged is the symptom it
// recorded, or null.
app.post("/chat", async (c) => {
  const body = await parseBody(
    c,
    z.object({
      messages: z
        .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) }))
        .min(1)
        .max(50),
      timeZone: z.string().max(64).optional(),
    }),
  );
  if (body.messages.at(-1)!.role !== "user") throw new HTTPException(400, { message: "last message must be from the user" });
  return c.json(await runChat(body.messages, body.timeZone));
});

// POST /transcribe: multipart form with `file` (WAV, MP3 or M4A/AAC, at most 7 MiB). Optional form
// field `log` = "voice" | "watch" also logs the transcript as a symptom from that source (the Watch
// Shortcut uses log=watch). Returns { text, logged }.
app.post("/transcribe", async (c) => {
  const form = await c.req.formData().catch(() => {
    throw new HTTPException(400, { message: "body must be multipart/form-data with a `file` field" });
  });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HTTPException(400, { message: "missing `file`" });
  if (file.size === 0) throw new HTTPException(400, { message: "`file` is empty" });
  if (file.size > MAX_AUDIO_BYTES) throw new HTTPException(413, { message: "audio is over 7 MiB" });
  const logAs = form.get("log");
  if (logAs != null && logAs !== "voice" && logAs !== "watch") throw new HTTPException(400, { message: "`log` must be voice or watch" });

  const text = await transcribe(file, file.name || "audio.m4a");
  const logged = logAs && text ? await logSymptom({ text, source: logAs }) : null;
  return c.json({ text, logged });
});

// POST /visits: a whole doctor's appointment. Multipart form with `file` (16 kHz mono 16-bit PCM WAV,
// up to 150 MB) and optional `at` (ISO 8601 time of the visit). Transcribes in ~3 minute chunks, then
// summarises with the E2EE chat model and splits it into speaker turns (in parallel); takes about a
// minute per 10 minutes of audio. Returns 201 with { id, at, createdAt, durationSeconds, title, summary,
// transcript, turns: [{ speaker, text }] }: speakers are "Person 1", "Person 2"… or "Doctor"/"You" when
// clear from the content, text verbatim from the transcript; turns is [] if labelling failed.
// 400 bad input, 413 too large, 502 model failure ({ error }).
app.post("/visits", async (c) => {
  if (declaredSizeTooLarge(c.req.header("content-length"))) return c.json({ error: "recording is over 150 MB" }, 413);
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "body must be multipart/form-data with a `file` field" }, 400);
  const upload = await readVisitUpload(form);
  if (!upload.ok) return c.json({ error: upload.error }, upload.status);
  const created = await createVisit(upload);
  if (!created.ok) return c.json({ error: created.error }, created.status);
  return c.json(created.visit, 201);
});

// GET /visits?limit=50: { visits: [{ id, at, createdAt, durationSeconds, title, summary }] }, newest first, no transcript or turns.
app.get("/visits", (c) => {
  const limit = Math.min(500, Math.max(1, Number(c.req.query("limit")) || 50));
  return c.json({ visits: listVisits(limit) });
});

// GET /visits/:id: the full visit including transcript and turns ([] for visits stored before diarization).
app.get("/visits/:id", (c) => {
  const visit = getVisit(c.req.param("id"));
  return visit ? c.json(visit) : c.json({ error: "not found" }, 404);
});

app.delete("/visits/:id", (c) => (deleteVisit(c.req.param("id")) ? c.body(null, 204) : c.json({ error: "not found" }, 404)));

// POST /enrich: search what people with similar symptoms reported (context.dev), summarize with the
// E2EE model, cache it, and return it. Takes 10-40 s. Optional JSON body { timeZone } (IANA name)
// so dates in the summary prompt are in the user's local time.
app.post("/enrich", async (c) => {
  const raw = await c.req.json().catch(() => null);
  const body = z.object({ timeZone: z.string().max(64).optional() }).safeParse(raw ?? {});
  return c.json(await runEnrichment(body.success ? body.data.timeZone : undefined));
});

// GET /enrich/latest: the cached result, instantly (404 if enrichment has never run).
app.get("/enrich/latest", (c) => {
  const latest = latestEnrichment();
  return latest ? c.json(latest) : c.json({ error: "no enrichment yet" }, 404);
});

// POST /vitals: the daily Apple Health Shortcut. Body: { date: "YYYY-MM-DD", steps, restingHeartRate,
// sleepSeconds (numbers, numeric strings or null), source?: "shortcut" }. One row per date: a re-post
// replaces it. Returns the stored row with updatedAt.
app.post("/vitals", async (c) => c.json(upsertVitals(await parseBody(c, vitalsBodySchema))));

// GET /vitals?days=30: newest first.
app.get("/vitals", (c) => c.json({ vitals: listVitals(vitalsDaysSchema.parse(c.req.query("days") ?? 30)) }));

// GET /vitals/latest: the newest day plus lastSyncedAt (404 if nothing has synced).
app.get("/vitals/latest", (c) => {
  const latest = latestVitals();
  return latest ? c.json({ ...latest.vitals, lastSyncedAt: latest.lastSyncedAt }) : c.json({ error: "no vitals yet" }, 404);
});

app.delete("/vitals/:date", (c) => (deleteVitals(c.req.param("date")) ? c.body(null, 204) : c.json({ error: "not found" }, 404)));

app.notFound((c) => c.json({ error: "not found" }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  if (err instanceof TrustedRouterError) {
    console.error(err.message);
    return c.json({ error: err.message }, err.status as 400);
  }
  console.error(err);
  return c.json({ error: "internal error" }, 500);
});

serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => {
  console.log(`Heally API on http://${HOST}:${info.port} (chat ${E2EE_CHAT_MODEL}, transcribe ${E2EE_TRANSCRIBE_MODEL})`);
  if (!TRUSTED_ROUTER_API_KEY) console.warn("TRUSTED_ROUTER_API_KEY is not set: LLM calls will fail with 503");
  if (!API_TOKEN) console.warn("API_TOKEN is not set: the API is open to anyone who can reach it");
  if (!CONTEXT_DEV_API_KEY) console.warn("CONTEXT_DEV_API_KEY is not set: /enrich uses keyless search (snippets only, rate limited)");
});
startEnrichTimer(ENRICH_INTERVAL_MINUTES);
