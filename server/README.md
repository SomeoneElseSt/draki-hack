# Heally API (`server/`)

One small HTTP service for the Heally app, the in-app voice button and the Apple Watch Shortcut.
TypeScript + [Hono](https://hono.dev), SQLite through Node's built-in `node:sqlite` (no native
modules to compile), and TrustedRouter for every model call.

**Privacy rule:** every TrustedRouter call uses an **E2EE-tagged** model, set in one place
(`src/config.ts`): chat and structuring use `trustedrouter/e2e`, transcription uses
`openai/whisper-large-v3-turbo` (E2EE + ZDR). There is no fallback to a non-E2EE model. The phone
never sees the TrustedRouter key; it only talks to this server.

## Run locally

```sh
cd server
cp .env.example .env        # put TRUSTED_ROUTER_API_KEY in it (never commit .env)
pnpm install
pnpm dev                    # http://0.0.0.0:8787, reloads on change
```

The phone reaches it over the LAN at `http://<your-laptop-ip>:8787`.

## Deploy on a VM (AWS EC2, or any Linux box)

Docker:

```sh
docker build -t heally-api server/
docker run -d --name heally-api --restart unless-stopped -p 8787:8787 \
  -e TRUSTED_ROUTER_API_KEY=... -e API_TOKEN=... -v heally-data:/data heally-api
```

Without Docker (Node >= 22.13): `pnpm install && pnpm build`, put the keys in `server/.env`, then
`pnpm start`, or install `heally-api.service` for systemd.

On any VM the internet can reach, **set `API_TOKEN`**; the app then sends
`Authorization: Bearer <API_TOKEN>` on every request. Put HTTPS in front (Caddy:
`caddy reverse-proxy --from api.example.com --to :8787`), since iOS blocks plain HTTP outside the LAN.

## API

All bodies are JSON unless noted. Errors are `{ "error": string }` with a 4xx/5xx status.
`GET /health` is open; everything else needs the bearer token when `API_TOKEN` is set.

A **Symptom** is:

```ts
{
  id: string;
  text: string;                       // what the user said
  source: "app" | "voice" | "watch" | "chat";
  at: string;                         // ISO time it happened (defaults to logging time)
  createdAt: string;                  // ISO time stored
  severity: number | null;            // 1-10, only if the user gave it
  structured: {                       // filled by the LLM; null if that failed
    symptom: string; bodyArea: string | null; duration: string | null;
    severity: number | null; summary: string;
  } | null;
  structureError: string | null;
}
```

| Method & path | Body | Returns |
|---|---|---|
| `GET /health` | | `{ ok, chatModel, transcribeModel, keyConfigured }` |
| `POST /symptoms` | `{ text, source?: "app"\|"voice"\|"watch"\|"chat", severity?: 1-10, at?: ISO }` | `201` Symptom |
| `GET /symptoms?limit=50` | | `{ symptoms: Symptom[] }`, newest first |
| `GET /symptoms/:id` | | Symptom |
| `DELETE /symptoms/:id` | | `204` |
| `POST /chat` | `{ messages: [{ role: "user"\|"assistant", content }], timeZone?: IANA }`, ending with the user's message | `{ reply, logged: Symptom \| null }` |
| `POST /transcribe` | multipart: `file` (WAV/MP3/M4A, at most 7 MiB), optional `log` = `voice`\|`watch` | `{ text, logged: Symptom \| null }` |
| `POST /enrich` | optional `{ timeZone?: IANA }` | Enrichment (takes 10-40 s; also cached) |
| `GET /enrich/latest` | | the cached Enrichment, or `404` if it has never run |

An **Enrichment** is what people with similar symptoms reported online, built from the last 14 days
of symptoms. Never a diagnosis; show `disclaimer` with it.

```ts
{
  overview: string;
  possibilities: {
    label: string;                    // what people said it turned out to be
    why: string;                      // "People with similar symptoms reported..."
    whatHelped: string[]; whatMadeWorse: string[];
    whenToSeeADoctor: string | null;
    sources: { title: string; url: string; site: string; kind: "community" | "clinical" }[];
  }[];
  queries: string[];                  // the generic queries sent to context.dev
  basedOn: string[];                  // symptom ids
  disclaimer: string;
  updatedAt: string;                  // ISO
}
```

How it works: the E2EE model writes 1-3 **generic** queries from the symptoms (no names, dates or
other personal details, and the server strips emails, phone numbers, URLs and dates as a last
check). Only those queries go to context.dev. Each one is searched on Reddit, Quora and health forums
(people's own accounts, `kind: "community"`), plus one plain search for a few clinical pages for
grounding (`kind: "clinical"`). The E2EE model summarizes mainly from the community accounts,
citing them, and any notes about its own process are stripped from user-facing fields. With `CONTEXT_DEV_API_KEY` set it reads
passages from each page; without it, keyless search gives titles and snippets only (rate limited).
Set `ENRICH_INTERVAL_MINUTES` to refresh in the background after new symptoms are logged.

A symptom is always stored, even if the model call fails (then `structured` is null and
`structureError` says why). `POST /chat` logs a symptom when the user's latest message describes
one. The Watch Shortcut posts its recording to `/transcribe` with `log=watch`.

`POST /chat` gives the model the user's **whole** symptom log (structured fields, timestamps and the
latest enrichment), newest first. `trustedrouter/e2e` advertises a 1M-token context, but the pool
contains smaller models too, so history beyond `CHAT_HISTORY_MAX_CHARS` (default 1M chars, about
250k tokens) is trimmed newest-first with a note saying how many entries were left out.

`timeZone` is an IANA name (`America/Los_Angeles`). When sent, every date shown to the model is
rendered in the user's local time; without it, UTC is used.
