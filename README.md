# Heally

**Your health profile in one place, with every AI call end-to-end encrypted.**

Asking a chatbot about your health means handing your data to an AI company. Heally gives you the same help privately: it brings your symptoms, doctor visits, Apple Health and MyChart data into one profile. All AI runs on encrypted (E2EE) models through [TrustedRouter](https://trustedrouter.com).

## Features

- **Log symptoms** by typing, by voice, or with one tap on your Apple Watch.
- **Record doctor visits** to get a plain-language recap and a word-for-word Doctor / You transcript.
- **Get reminders** for what the doctor asked you to do.
- **Sync Apple Health** automatically: steps, heart rate and sleep, through an iOS Shortcut.
- **Import MyChart** history, and export your record (FHIR, IPS, CSV) in one tap.
- **Chat** with an assistant that knows your whole history and never diagnoses.
- **See what others reported** with similar symptoms on Reddit, forums and research, with sources.

## How it works

```mermaid
flowchart LR
  AH["Apple Health"] -->|iOS Shortcut| S
  W["Apple Watch"] -->|voice note| S
  M["MyChart"] -->|history| S
  App["Heally app<br/>symptoms · chat · visits"] <--> S["Heally server"]
  S <-->|encrypted| AI["🔒 TrustedRouter<br/>E2EE AI"]
  S -->|anonymous search| C["context.dev"]
  S -->|reminders| App
```

1. Your data comes in from the app, the Watch, Apple Health and MyChart.
2. The server stores it and sends it only to encrypted AI models, for transcription, summaries and chat.
3. Web searches use generic queries with no personal details.
4. You get back one health profile, visit recaps and reminders.

## Run it

```sh
# Server
cd server && cp .env.example .env   # add TRUSTED_ROUTER_API_KEY
pnpm install && pnpm dev            # http://localhost:8787

# App (Expo Go on your iPhone)
pnpm install
EXPO_PUBLIC_API_URL=http://<your-mac-ip>:8787 pnpm start
```

API details: [`server/README.md`](server/README.md)

## Built with

Expo (React Native) · Node + Hono + SQLite · TrustedRouter E2EE models · context.dev · iOS Shortcuts
