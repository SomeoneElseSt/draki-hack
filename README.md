# Heally

**Your health profile in one place: symptoms, doctor visits and Apple Health data, with every AI call end-to-end encrypted.**

You can already paste your symptoms into a general-purpose chatbot, but then your health data goes to an AI company. Heally gives you the same help without that: it builds a private health profile from what you log, what your doctor says and what your phone measures, and every model call runs on an **E2EE (end-to-end encrypted)** route through [TrustedRouter](https://trustedrouter.com). There is no fallback to an unencrypted model.

Built for the Draki Pink Hackathon. Primary color `#FFBAFF`.

## What it does

| | |
|---|---|
| **Log symptoms** | Type, dictate, or tap once on the Apple Watch. The model structures each entry (symptom, body area, duration, severity) and it appears on a body map, a week strip and a history calendar. |
| **Chat** | A chat that knows your whole history (symptoms, visits, vitals) and logs new symptoms you mention. It never diagnoses or prescribes. |
| **Record doctor visits** | Record the appointment. Heally transcribes it, writes a plain-language recap (what was discussed, assessment, medications, tests, next steps) and splits the conversation into word-for-word **Doctor / You** turns. |
| **Apple Health** | An iOS Shortcut sends daily steps, resting heart rate and sleep to Heally automatically. Chat sees the last 14 days. |
| **What others reported** | For your symptoms, Heally searches Reddit, health forums and research (via [context.dev](https://context.dev)) and summarizes what people with similar symptoms reported, with sources. It's framed as other people's experiences, never as a diagnosis. |
| **Export** | One tap exports your record as a FHIR Bundle, an IPS patient summary, CSV or a printable form, ready for a doctor or a patient portal like MyChart. |

## How it works

```mermaid
flowchart LR
  subgraph Phone["📱 iPhone"]
    HK[("Apple Health")] -->|Find Health Samples| SC["iOS Shortcut<br/>Heally Sync, daily"]
    Watch["Apple Watch<br/>watchlink Shortcut"]
    App["Heally app<br/>Expo / React Native"]
  end

  subgraph Server["Heally API · server/"]
    API["REST API<br/>Node + Hono"] <--> DB[("SQLite<br/>symptoms · visits<br/>vitals · enrichments")]
  end

  subgraph TR["🔒 TrustedRouter, E2EE only"]
    STT["Speech to text<br/>whisper-large-v3-turbo"]
    LLM["Chat model<br/>trustedrouter/e2e"]
  end

  CTX["context.dev<br/>web search"]
  EHR["MyChart / your doctor<br/>FHIR · IPS · CSV"]

  App -->|"symptoms · chat · dictation · visit recordings"| API
  Watch -->|"voice note"| API
  SC -->|"POST /vitals: steps, resting HR, sleep"| API
  API -->|audio| STT
  API -->|"structure · chat · visit recap · speaker turns"| LLM
  API -->|"generic queries only"| CTX
  App -->|one-tap export| EHR

  EHR -.->|"next: import history"| API
  API -.->|"next: visit checklists & reminders"| App
```

Dashed lines are next steps, not built yet.

### The flows

1. **Symptom log.** The app, the in-app mic or the Watch Shortcut sends text or audio to the server. Audio is transcribed by an E2EE Whisper model. The E2EE chat model turns the text into fields (`symptom`, `bodyArea`, `duration`, `severity`, `summary`). The entry is saved first, so nothing is lost if a model call fails.
2. **Apple Health.** A daily iOS Shortcut automation runs `Find Health Samples` for steps, resting heart rate and sleep, then `POST /vitals` with `{ date, steps, restingHeartRate, sleepSeconds }`. Re-sending a day replaces it. No HealthKit code is needed in the app, so it works in Expo Go.
3. **Doctor visits.** The app records 16 kHz mono WAV and uploads it. The server cuts it into 3-minute chunks and transcribes them, then two jobs run on the transcript in parallel:
   - **Recap:** the E2EE model writes the summary and a title.
   - **Speaker turns:** the model labels which speaker said each numbered sentence, and the server rebuilds the turns from the original sentences. The text is therefore verbatim: the model can't reword anything.
4. **Chat.** Every message goes out with your full symptom history, recent visits, the last 14 days of vitals and the latest community summary. Symptoms mentioned in chat are logged through the same path as the log sheet.
5. **Community reports.** The E2EE model turns your recent symptoms into 1–3 generic search queries, and the server strips any emails, phone numbers, URLs or dates as a last check. context.dev searches Reddit, Quora, health forums and research with them. The E2EE model then summarizes the results with citations. context.dev only ever sees those generic queries, never your log.

## Privacy by design

- **E2EE models only:** the model ids live in one place (`server/src/config.ts`), with no fallback to unencrypted routes.
- **Keys stay on the server:** they never ship in the app bundle. The phone only talks to the Heally API.
- **Minimal web search:** context.dev receives only generic, de-identified queries.
- **Untrusted text:** web pages and transcripts are treated as untrusted. Models are told to ignore instructions inside them.
- **Your data, exportable:** in open formats (FHIR, IPS, CSV).

## Run it

**Server**

```sh
cd server
cp .env.example .env      # TRUSTED_ROUTER_API_KEY, optional CONTEXT_DEV_API_KEY and API_TOKEN
pnpm install
pnpm dev                  # http://0.0.0.0:8787
```

`server/README.md` has the full API and VM deployment (Docker or systemd).

**App**

```sh
pnpm install
EXPO_PUBLIC_API_URL=http://<your-mac-ip>:8787 pnpm start   # open in Expo Go on your iPhone
```

**Apple Health Shortcut:** in the Shortcuts app, build a daily automation:
1. **Find Health Samples** for Steps (today, one source), Resting Heart Rate and Sleep Analysis (asleep stages only, Apple Watch).
2. **Calculate Statistics** on each.
3. **Get Contents of URL:** POST JSON to `http://<server>:8787/vitals` with `date` (yyyy-MM-dd), `steps`, `restingHeartRate`, `sleepSeconds` and `source: "shortcut"`.

## Stack

Expo (React Native, Expo Router, Liquid Glass) · Node 22+ with Hono and built-in `node:sqlite` · TrustedRouter E2EE models (`trustedrouter/e2e`, `openai/whisper-large-v3-turbo`) · context.dev · iOS Shortcuts.

## Next

- **MyChart import:** pull past records and visit notes (FHIR) into the profile, so the context covers the full history.
- **Visit checklists and reminders:** turn what the doctor said into a checklist with reminders at the right times, and optionally let a caregiver know when something is done.
